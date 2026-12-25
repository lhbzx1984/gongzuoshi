import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { CampusJob } from "@/lib/types";

export const maxDuration = 60;

// offer先生校招数据开放平台（https://developer.offerxiansheng.com）
// 数据源为平台已获授权的聚合数据，本系统只做实时调用展示，不落地入库
const OFFER_BASE = "https://openapi.offerxiansheng.com/backend-service";

interface MatchBody {
  keywords?: string;
  city?: string;
  graduationYear?: number;
  educationLevel?: string;
}

interface OfferRawItem {
  id?: string;
  recruitInfoName?: string | null;
  enterpriseName?: string | null;
  tag?: string | null;
  recruitBusinessName?: string | null;
  companyType?: string | null;
  beginTime?: string | null;
  endTime?: string | null;
  domesticGraduationDate?: string | null;
  domesticGraduationTime?: string | null;
  domesticEducation?: string | null;
  recruitPosInfoNameList?: string | null;
  content?: string | null;
  cityNameList?: string | null;
  url?: string | null;
  announcementUrl?: string | null;
  releaseSource?: string | null;
  updateTime?: string | null;
}

interface LlmVerdict {
  i: number;
  score: number;
  reason: string;
}

// 归一化 base_url 为完整的 chat/completions 端点（与简历 AI 润色一致）
function toChatEndpoint(raw: string): string {
  let base = raw.trim().replace(/\/+$/, "");
  // 用户漏写协议头时自动补 https://
  if (!/^https?:\/\//i.test(base)) base = `https://${base}`;
  if (base.endsWith("/chat/completions")) return base;
  if (/\/v\d+(beta)?$/.test(base)) return `${base}/chat/completions`;
  return `${base}/v1/chat/completions`;
}

// 透传 undici fetch failed 的底层原因（DNS/连接/TLS 等），否则用户只能看到 "fetch failed"
function describeNetworkError(err: unknown): string {
  if (!(err instanceof Error)) return "未知错误";
  let msg = err.message;
  const cause = (err as { cause?: unknown }).cause;
  if (cause instanceof AggregateError && Array.isArray(cause.errors) && cause.errors.length) {
    const first = cause.errors[0];
    msg += `（${first instanceof Error ? first.message : String(first)}）`;
  } else if (cause instanceof Error) {
    msg += `（${cause.message}）`;
  } else if (typeof cause === "string" && cause) {
    msg += `（${cause}）`;
  }
  return msg;
}

function mapJob(raw: OfferRawItem, index: number): CampusJob {
  return {
    id: raw.id || `job-${index}`,
    title: raw.recruitInfoName ?? "",
    company: raw.enterpriseName ?? "",
    tag: raw.tag ?? "",
    industry: raw.recruitBusinessName ?? "",
    companyType: raw.companyType ?? "",
    positions: raw.recruitPosInfoNameList ?? "",
    cities: raw.cityNameList ?? "",
    education: raw.domesticEducation ?? "",
    graduationNote: [raw.domesticGraduationDate, raw.domesticGraduationTime]
      .filter(Boolean)
      .join(" "),
    beginTime: raw.beginTime ?? "",
    endTime: raw.endTime ?? "",
    url: raw.url ?? "",
    announcementUrl: raw.announcementUrl ?? "",
    source: raw.releaseSource ?? "",
    updateTime: raw.updateTime ?? "",
  };
}

interface SearchParams {
  keywords: string;
  city: string;
  graduationYear: number;
  educationLevel: string;
}

// 单次调用上游搜索
async function searchOnce(
  apiKey: string,
  params: SearchParams,
  opts: { relaxEducation?: boolean; relaxCity?: boolean; limit?: number } = {},
): Promise<CampusJob[]> {
  const payload: Record<string, unknown> = { limit: opts.limit ?? 30 };
  if (params.keywords.trim()) payload.keywords = params.keywords.trim();
  if (params.city.trim() && params.city.trim() !== "不限" && !opts.relaxCity)
    payload.city = params.city.trim();
  if (params.graduationYear > 2000) payload.graduationYear = params.graduationYear;
  if (params.educationLevel.trim() && params.educationLevel.trim() !== "不限" && !opts.relaxEducation)
    payload.educationLevel = params.educationLevel.trim();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const res = await fetch(`${OFFER_BASE}/open/v1/campus-recruit/search`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`校招数据接口返回 HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      code?: number;
      message?: string;
      data?: { items?: OfferRawItem[] };
    };
    // 业务错误码：7001 Key 无效 / 7002 已撤销 / 7003 配额用完 / 7004 频率超限
    if (json.code !== 1000) {
      const hints: Record<number, string> = {
        7001: "API Key 无效，请检查配置的 sk_offer_live_ 密钥",
        7002: "API Key 已撤销，请在开放平台重新获取",
        7003: "本月调用配额已用完，请等待重置或联系平台",
        7004: "请求频率超限，请稍后再试",
      };
      throw new Error(hints[json.code ?? 0] ?? `校招数据接口业务错误（code ${json.code}）：${json.message ?? ""}`);
    }
    return (json.data?.items ?? []).map(mapJob);
  } finally {
    clearTimeout(timer);
  }
}

// 多关键词检索：先整串搜；为空时逐个关键词搜并按 id 去重合并；
// 仍为空则依次放宽学历、城市条件。放宽动作记录在返回的 note 中。
async function fetchJobsWithFallback(
  apiKey: string,
  params: SearchParams,
): Promise<{ jobs: CampusJob[]; notes: string[] }> {
  const notes: string[] = [];
  // 归一化关键词：中文逗号/空格 → 英文逗号
  const normalized: SearchParams = {
    ...params,
    keywords: params.keywords.replace(/[，\s]+/g, ",").replace(/,{2,}/g, ",").replace(/^,|,$/g, ""),
  };

  // 1. 整串搜索
  let jobs = await searchOnce(apiKey, normalized);
  if (jobs.length > 0) return { jobs, notes };

  // 2. 多关键词时逐个搜索合并（最多取前 5 个，每个 12 条，总上限受配额约束）
  const kwList = normalized.keywords.split(",").map((k) => k.trim()).filter(Boolean);
  if (kwList.length > 1) {
    const merged = new Map<string, CampusJob>();
    for (const kw of kwList.slice(0, 5)) {
      try {
        const part = await searchOnce(apiKey, { ...normalized, keywords: kw }, { limit: 12 });
        part.forEach((j) => {
          if (!merged.has(j.id)) merged.set(j.id, j);
        });
      } catch {
        // 单个关键词失败不阻断整体
      }
    }
    if (merged.size > 0) {
      notes.push("已按各关键词分别检索并合并结果");
      return { jobs: [...merged.values()], notes };
    }
  }

  // 3. 放宽学历要求重试
  if (normalized.educationLevel.trim() && normalized.educationLevel.trim() !== "不限") {
    jobs = await searchOnce(apiKey, normalized, { relaxEducation: true });
    if (jobs.length > 0) {
      notes.push("精确学历要求下没有岗位，已放宽学历条件");
      return { jobs, notes };
    }
  }

  // 4. 放宽城市重试
  if (normalized.city.trim() && normalized.city.trim() !== "不限") {
    jobs = await searchOnce(apiKey, normalized, { relaxEducation: true, relaxCity: true });
    if (jobs.length > 0) {
      notes.push("已放宽学历与城市条件");
      return { jobs, notes };
    }
  }

  return { jobs: [], notes };
}

async function scoreWithLlm(
  llm: { baseUrl: string; modelId: string; apiKey: string },
  studentSummary: string,
  jobs: CampusJob[],
): Promise<{ verdicts: Map<string, LlmVerdict>; error: string | null }> {
  const brief = jobs.map((j, i) => ({
    i,
    岗位: j.title,
    公司: j.company,
    职能: j.positions,
    城市: j.cities,
    学历要求: j.education,
    截止: j.endTime,
    详情: (j.industry ? `行业：${j.industry}。` : "") + "",
  }));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 50_000);
  try {
    const res = await fetch(toChatEndpoint(llm.baseUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${llm.apiKey}`,
      },
      body: JSON.stringify({
        model: llm.modelId,
        temperature: 0.3,
        messages: [
          {
            role: "system",
            content:
              "你是校招岗位匹配助手。根据学生的专业、技能、获奖与项目经历，为每个候选岗位打匹配分（0-100 整数）并用一句话说明匹配理由（30字内，中文）。只输出 JSON 数组，格式：[{\"i\":0,\"score\":85,\"reason\":\"...\"}]，不要输出任何其他文字。",
          },
          {
            role: "user",
            content:
              `学生画像：\n${studentSummary}\n\n候选岗位列表：\n${JSON.stringify(brief)}`,
          },
        ],
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      return { verdicts: new Map(), error: `大模型 HTTP ${res.status}` };
    }
    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = json.choices?.[0]?.message?.content?.trim() ?? "";
    // 容错解析：截取第一个 [ 到最后一个 ] 之间的内容
    const start = text.indexOf("[");
    const end = text.lastIndexOf("]");
    if (start === -1 || end <= start) {
      return { verdicts: new Map(), error: "大模型返回格式异常" };
    }
    const parsed = JSON.parse(text.slice(start, end + 1)) as LlmVerdict[];
    const verdicts = new Map<string, LlmVerdict>();
    parsed.forEach((v) => {
      if (typeof v.i === "number" && jobs[v.i]) {
        verdicts.set(jobs[v.i].id, {
          i: v.i,
          score: Math.max(0, Math.min(100, Math.round(Number(v.score) || 0))),
          reason: String(v.reason ?? "").slice(0, 80),
        });
      }
    });
    return { verdicts, error: verdicts.size ? null : "大模型未给出有效评分" };
  } catch (err) {
    const message =
      err instanceof Error && err.name === "AbortError"
        ? "大模型响应超时（50 秒）"
        : describeNetworkError(err);
    return { verdicts: new Map(), error: message };
  } finally {
    clearTimeout(timer);
  }
}

// 按用户限流：滑动窗口 60 秒内最多 5 次匹配，保护平台月度配额不被单人刷爆
// （单进程 systemd 部署，内存 Map 即可；多实例部署时需换共享存储）
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 5;
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const list = (rateBuckets.get(userId) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (list.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(userId, list);
    return false;
  }
  list.push(now);
  rateBuckets.set(userId, list);
  // 防泄漏：桶数过多时清理已过期的
  if (rateBuckets.size > 1000) {
    for (const [uid, ts] of rateBuckets) {
      if (ts.every((t) => now - t >= RATE_LIMIT_WINDOW_MS)) rateBuckets.delete(uid);
    }
  }
  return true;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  if (!checkRateLimit(data.user.id)) {
    return NextResponse.json(
      { error: "操作太频繁：每分钟最多匹配 5 次，请稍后再试" },
      { status: 429 },
    );
  }

  const apiKey = process.env.OFFER_CAMPUS_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "校招数据服务未开通：管理员尚未配置 OFFER_CAMPUS_API_KEY" },
      { status: 503 },
    );
  }

  let body: MatchBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求体格式错误" }, { status: 400 });
  }

  // 1. 拉取学生画像（获奖/作品/资料，用于 LLM 打分）
  const [{ data: profile }, { data: awards }, { data: works }] = await Promise.all([
    supabase
      .from("profiles")
      .select("name, major, grade, skills")
      .eq("id", data.user.id)
      .single(),
    supabase
      .from("awards")
      .select("title, level")
      .eq("user_id", data.user.id)
      .order("award_date", { ascending: false })
      .limit(10),
    supabase
      .from("works")
      .select("title, description")
      .eq("user_id", data.user.id)
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const studentSummary = [
    profile?.name ? `姓名：${profile.name}` : "",
    profile?.major ? `专业：${profile.major}` : "",
    profile?.grade ? `年级：${profile.grade}` : "",
    profile?.skills?.length ? `技能：${profile.skills.join("、")}` : "",
    awards?.length ? `获奖：${awards.map((a) => `${a.title}（${a.level}）`).join("、")}` : "",
    works?.length ? `项目/作品：${works.map((w) => w.title).join("、")}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  // 2. 调用 offer先生 校招搜索（含多关键词拆分与条件放宽的降级策略）
  let jobs: CampusJob[];
  let notes: string[] = [];
  try {
    const result = await fetchJobsWithFallback(apiKey, {
      keywords: body.keywords ?? "",
      city: body.city ?? "",
      graduationYear: body.graduationYear ?? 0,
      educationLevel: body.educationLevel ?? "",
    });
    jobs = result.jobs;
    notes = result.notes;
  } catch (err) {
    const message = err instanceof Error && err.name === "AbortError" ? "校招数据接口响应超时（20 秒）" : err instanceof Error ? err.message : "调用失败";
    return NextResponse.json({ error: message }, { status: 502 });
  }

  if (!jobs.length) {
    return NextResponse.json({
      ok: true,
      jobs: [],
      scored: false,
      note: "没有找到符合条件的校招岗位，可更换关键词或放宽条件后重试",
    });
  }

  // 3. 学生个人大模型打分（未配置或失败时优雅降级为不带分列表）
  const { data: cfg } = await supabase
    .from("user_settings")
    .select("llm_base_url,llm_model_id,llm_api_key")
    .eq("user_id", data.user.id)
    .maybeSingle();

  const baseUrl = cfg?.llm_base_url?.trim();
  const modelId = cfg?.llm_model_id?.trim();
  const userLlmKey = cfg?.llm_api_key?.trim();

  if (!baseUrl || !modelId || !userLlmKey || !studentSummary) {
    return NextResponse.json({
      ok: true,
      jobs: jobs.map((j) => ({ ...j, score: null, reason: null })),
      scored: false,
      note: [
        ...notes,
        !userLlmKey ? "未配置个人大模型（设置页填写后可获 AI 匹配评分）" : "资料太少，无法 AI 评分",
      ].join("；"),
    });
  }

  const { verdicts, error } = await scoreWithLlm(
    { baseUrl, modelId, apiKey: userLlmKey },
    studentSummary,
    jobs,
  );

  const scoredJobs = jobs.map((j) => {
    const v = verdicts.get(j.id);
    return { ...j, score: v?.score ?? null, reason: v?.reason ?? null };
  });

  // 有评分的排前面
  scoredJobs.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));

  return NextResponse.json({
    ok: true,
    jobs: scoredJobs,
    scored: verdicts.size > 0,
    note: verdicts.size
      ? notes.length
        ? notes.join("；")
        : null
      : `AI 评分未完成（${error}），已返回原始岗位列表`,
  });
}
