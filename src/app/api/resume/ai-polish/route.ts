import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

interface PolishBody {
  summary?: string;
  resume?: Record<string, unknown>;
}

// 归一化 base_url 为完整的 chat/completions 端点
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

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const { data: cfg } = await supabase
    .from("user_settings")
    .select("llm_base_url,llm_model_id,llm_api_key")
    .eq("user_id", data.user.id)
    .maybeSingle();

  const baseUrl = cfg?.llm_base_url?.trim();
  const modelId = cfg?.llm_model_id?.trim();
  const apiKey = cfg?.llm_api_key?.trim();

  if (!baseUrl || !modelId || !apiKey) {
    return NextResponse.json(
      { error: "大模型未配置：请到「设置」页填写 Base URL / Model ID / API Key 三要素" },
      { status: 503 },
    );
  }

  let body: PolishBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求体格式错误" }, { status: 400 });
  }

  const context = [
    body.summary ? `当前个人概述：\n${body.summary}` : "",
    body.resume ? `简历其他内容：\n${JSON.stringify(body.resume, null, 0).slice(0, 3000)}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 55_000);

    const upstream = await fetch(toChatEndpoint(baseUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: modelId,
        temperature: 0.6,
        messages: [
          {
            role: "system",
            content:
              "你是资深简历顾问。请根据学生提供的简历内容，润色或撰写一段简洁有力的个人概述（80-150字），突出专业方向、技能优势与求职意向，语言专业自然，不堆砌形容词。只输出润色后的概述文本，不要任何解释、标题或引号。",
          },
          { role: "user", content: context || "请为一名即将毕业的大学生撰写一段通用的简历个人概述。" },
        ],
      }),
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));

    if (!upstream.ok) {
      const detail = (await upstream.text()).slice(0, 300);
      return NextResponse.json(
        { error: `大模型调用失败（HTTP ${upstream.status}）：${detail}` },
        { status: 502 },
      );
    }

    const json = (await upstream.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = json.choices?.[0]?.message?.content?.trim();
    if (!text) {
      return NextResponse.json({ error: "大模型返回了空内容" }, { status: 502 });
    }
    return NextResponse.json({ ok: true, text });
  } catch (err) {
    const message =
      err instanceof Error && err.name === "AbortError"
        ? "大模型响应超时（55 秒）"
        : describeNetworkError(err);
    return NextResponse.json({ error: "大模型调用失败：" + message }, { status: 502 });
  }
}
