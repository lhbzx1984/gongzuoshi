/* 简历模板系统：内置模板 + 自定义上传模板（占位符替换） */

export interface RenderItem {
  title: string;
  date: string;
  detail: string;
  link: string;
}

export interface RenderData {
  name: string;
  email: string;
  phone: string;
  birthDate: string;
  major: string;
  grade: string;
  className: string;
  studentNo: string;
  school: string;
  period: string;
  summary: string;
  skillsText: string;
  experiences: RenderItem[];
  projects: RenderItem[];
  awards: RenderItem[];
}

export interface ResumeTemplate {
  id: string;
  name: string;
  desc: string;
  /** 返回完整 HTML 文档字符串（内联样式为主，兼容邮件正文） */
  render: (data: RenderData, avatarUrl: string | null) => string;
}

/* ---------- 公共工具 ---------- */

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtDate(d: string): string {
  return d ? d.replaceAll("-", ".") : "";
}

function splitSkills(skillsText: string): string[] {
  return skillsText
    .split(/[、,，;；\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function contactLine(data: RenderData): string {
  return [
    data.major
      ? `${data.grade ?? ""}${data.major}${data.className ? ` ${data.className}` : ""}`
      : "",
    data.phone,
    data.email,
  ]
    .filter(Boolean)
    .join("  ·  ");
}

function hasContent(items: RenderItem[], needTitleOnly = false): boolean {
  return items.some((it) => (needTitleOnly ? it.title : it.title || it.detail));
}

function doc(body: string, extraStyle = ""): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@page { margin: 14mm; }
* { box-sizing: border-box; }
body { margin: 0; background: #f4f4f5; }
.paper { width: 760px; margin: 0 auto; background: #fff; }
${extraStyle}
</style></head><body><div class="paper">${body}</div></body></html>`;
}

function avatarImg(url: string | null, size: number, style: string): string {
  if (!url) return "";
  return `<img src="${esc(url)}" width="${size}" height="${size}" style="${style}" />`;
}

/* 条目块（经典/紧凑通用） */
function itemBlock(it: RenderItem, accent = "#2563eb"): string {
  const detail = it.detail
    ? `<div style="white-space:pre-wrap;color:#52525b;margin-top:2px;">${esc(it.detail)}</div>`
    : "";
  const link = it.link
    ? `<a href="${esc(it.link)}" style="color:${accent};font-size:12px;margin-left:8px;">链接</a>`
    : "";
  return `<div style="margin-bottom:9px;">
    <div style="display:flex;justify-content:space-between;align-items:baseline;">
      <span><strong style="font-size:14px;">${esc(it.title)}</strong>${link}</span>
      <span style="color:#71717a;font-size:12.5px;flex-shrink:0;">${esc(fmtDate(it.date))}</span>
    </div>${detail}</div>`;
}

/* 技能标签 */
function skillTags(skills: string[], bg: string, border: string, color: string): string {
  return skills
    .map(
      (s) =>
        `<span style="display:inline-block;background:${bg};border:1px solid ${border};color:${color};border-radius:4px;padding:2px 10px;margin:0 6px 6px 0;font-size:12.5px;">${esc(s)}</span>`,
    )
    .join("");
}

/* ---------- 模板一：经典简约（默认） ---------- */

const classic: ResumeTemplate = {
  id: "classic",
  name: "经典简约",
  desc: "居中排版，单栏通栏，最通用",
  render: (data, avatarUrl) => {
    const skills = splitSkills(data.skillsText);
    const section = (title: string, body: string) =>
      body
        ? `<h3 style="border-bottom:2px solid #18181b;padding-bottom:5px;margin:20px 0 10px;font-size:15px;letter-spacing:1px;">${title}</h3>${body}`
        : "";

    const edu =
      data.school || data.period || data.major
        ? `<div style="display:flex;justify-content:space-between;">
            <strong>${esc(data.school || "学校名称")}${data.major ? ` · ${esc(data.major)}` : ""}</strong>
            <span style="color:#71717a;">${esc(data.period)}</span></div>
          ${(data.grade || data.className || data.studentNo)
            ? `<div style="color:#71717a;margin-top:3px;font-size:12.5px;">${[
                data.grade && `年级：${esc(data.grade)}`,
                data.className && `班级：${esc(data.className)}`,
                data.studentNo && `学号：${esc(data.studentNo)}`,
              ]
                .filter(Boolean)
                .join("　")}</div>`
            : ""}`
        : "";

    const body = `
      <div style="padding:40px 48px 48px;color:#27272a;font-size:13.5px;line-height:1.75;font-family:'Microsoft YaHei','PingFang SC',sans-serif;">
      <div style="display:flex;align-items:center;gap:20px;${avatarUrl ? "" : "justify-content:center;text-align:center;flex-direction:column;gap:0;"}">
        ${avatarImg(avatarUrl, 76, "border-radius:50%;object-fit:cover;border:3px solid #e4e4e7;flex-shrink:0;")}
        <div style="${avatarUrl ? "flex:1;" : ""}">
          <h1 style="margin:0;font-size:26px;letter-spacing:3px;${avatarUrl ? "" : "text-align:center;"}">${esc(data.name || "你的姓名")}</h1>
          <p style="margin:6px 0 0;color:#71717a;font-size:12.5px;${avatarUrl ? "" : "text-align:center;"}">${esc(contactLine(data))}</p>
        </div>
      </div>
      ${section("个人概述", data.summary.trim() ? `<p style="white-space:pre-wrap;margin:0;">${esc(data.summary)}</p>` : "")}
      ${section("教育背景", edu)}
      ${section("技能特长", skills.length ? skillTags(skills, "#fafafa", "#d4d4d8", "#3f3f46") : "")}
      ${section("实践经历", hasContent(data.experiences) ? data.experiences.filter((i) => i.title || i.detail).map((i) => itemBlock(i)).join("") : "")}
      ${section("项目经历", hasContent(data.projects) ? data.projects.filter((i) => i.title || i.detail).map((i) => itemBlock(i)).join("") : "")}
      ${section("荣誉奖项", hasContent(data.awards, true) ? data.awards.filter((i) => i.title).map((i) => itemBlock(i)).join("") : "")}
      </div>`;
    return doc(body);
  },
};

/* ---------- 模板二：现代侧栏 ---------- */

const modern: ResumeTemplate = {
  id: "modern",
  name: "现代侧栏",
  desc: "左侧信息栏 + 右侧主栏，视觉分层强",
  render: (data, avatarUrl) => {
    const skills = splitSkills(data.skillsText);
    const sideItem = (title: string, body: string) =>
      body
        ? `<div style="margin-bottom:16px;"><div style="font-size:13px;font-weight:bold;color:#fff;border-bottom:1px solid rgba(255,255,255,.35);padding-bottom:4px;margin-bottom:6px;letter-spacing:1px;">${title}</div><div style="font-size:12px;line-height:1.7;color:#e4e4e7;">${body}</div></div>`
        : "";

    const mainSection = (title: string, body: string) =>
      body
        ? `<div style="margin-bottom:16px;"><div style="font-size:14px;font-weight:bold;color:#0f766e;border-left:4px solid #0f766e;padding-left:8px;letter-spacing:1px;">${title}</div><div style="margin-top:8px;">${body}</div></div>`
        : "";

    const edu =
      data.school || data.period
        ? `<div style="margin-bottom:9px;"><div style="display:flex;justify-content:space-between;"><strong>${esc(data.school || "学校名称")}</strong><span style="color:#71717a;font-size:12px;">${esc(data.period)}</span></div>
          <div style="color:#52525b;font-size:12.5px;">${esc(data.major)}${data.grade ? ` · ${esc(data.grade)}级` : ""}${data.className ? ` · ${esc(data.className)}` : ""}</div></div>`
        : "";

    const body = `
      <div style="display:flex;min-height:1000px;font-family:'Microsoft YaHei','PingFang SC',sans-serif;">
      <aside style="width:240px;background:#134e4a;padding:28px 20px;color:#fff;flex-shrink:0;">
        ${avatarImg(avatarUrl, 96, "display:block;margin:0 auto 14px;border-radius:50%;object-fit:cover;border:3px solid rgba(255,255,255,.5);")}
        <h1 style="margin:0 0 4px;font-size:21px;text-align:center;letter-spacing:2px;">${esc(data.name || "你的姓名")}</h1>
        ${data.major ? `<p style="margin:0 0 16px;text-align:center;color:#99f6e4;font-size:12px;">${esc(data.major)}</p>` : ""}
        ${sideItem("联系方式", [data.phone && `<div>${esc(data.phone)}</div>`, data.email && `<div style="word-break:break-all;">${esc(data.email)}</div>`, data.birthDate && `<div>出生：${esc(data.birthDate)}</div>`].filter(Boolean).join(""))}
        ${sideItem("教育信息", [data.school && `<div>${esc(data.school)}</div>`, data.studentNo && `<div>学号：${esc(data.studentNo)}</div>`, data.period && `<div>${esc(data.period)}</div>`].filter(Boolean).join(""))}
        ${sideItem("技能特长", skills.length ? skills.map((s) => `<div style="margin-bottom:4px;">· ${esc(s)}</div>`).join("") : "")}
      </aside>
      <main style="flex:1;padding:30px 32px;color:#27272a;font-size:13px;line-height:1.75;">
        ${mainSection("个人概述", data.summary.trim() ? `<p style="white-space:pre-wrap;margin:0;">${esc(data.summary)}</p>` : "")}
        ${mainSection("教育背景", edu)}
        ${mainSection("实践经历", hasContent(data.experiences) ? data.experiences.filter((i) => i.title || i.detail).map((i) => itemBlock(i, "#0f766e")).join("") : "")}
        ${mainSection("项目经历", hasContent(data.projects) ? data.projects.filter((i) => i.title || i.detail).map((i) => itemBlock(i, "#0f766e")).join("") : "")}
        ${mainSection("荣誉奖项", hasContent(data.awards, true) ? data.awards.filter((i) => i.title).map((i) => itemBlock(i, "#0f766e")).join("") : "")}
      </main>
      </div>`;
    return doc(body);
  },
};

/* ---------- 模板三：紧凑专业 ---------- */

const compact: ResumeTemplate = {
  id: "compact",
  name: "紧凑专业",
  desc: "标题条 + 密排内容，一页容纳更多",
  render: (data, avatarUrl) => {
    const skills = splitSkills(data.skillsText);
    const bar = (title: string, body: string) =>
      body
        ? `<div style="margin-bottom:12px;"><div style="background:#1e293b;color:#fff;padding:4px 12px;font-size:13px;font-weight:bold;letter-spacing:2px;">${title}</div><div style="padding:8px 12px 0;">${body}</div></div>`
        : "";

    const kv = [
      data.major && `${data.grade ?? ""}${data.major}${data.className ? ` ${data.className}` : ""}`,
      data.phone && `电话：${data.phone}`,
      data.email && `邮箱：${data.email}`,
      data.birthDate && `出生：${data.birthDate}`,
    ]
      .filter(Boolean)
      .map(esc)
      .join("<span style='color:#94a3b8;margin:0 8px;'>|</span>");

    const body = `
      <div style="color:#1e293b;font-size:13px;line-height:1.7;font-family:'Microsoft YaHei','PingFang SC',sans-serif;">
      <header style="display:flex;align-items:center;gap:18px;border-bottom:3px solid #1e293b;padding:24px 28px 14px;">
        ${avatarImg(avatarUrl, 68, "border-radius:6px;object-fit:cover;flex-shrink:0;")}
        <div style="flex:1;">
          <h1 style="margin:0;font-size:23px;letter-spacing:2px;">${esc(data.name || "你的姓名")}</h1>
          <p style="margin:5px 0 0;font-size:12.5px;color:#475569;">${kv}</p>
        </div>
      </header>
      <div style="padding:16px 28px 32px;">
      ${bar("概述 / SUMMARY", data.summary.trim() ? `<p style="white-space:pre-wrap;margin:0;">${esc(data.summary)}</p>` : "")}
      ${bar("教育背景 / EDUCATION", (data.school || data.period || data.major) ? `<div style="display:flex;justify-content:space-between;"><strong>${esc(data.school || "学校名称")}${data.major ? ` · ${esc(data.major)}` : ""}</strong><span style="color:#64748b;">${esc(data.period)}</span></div>${(data.grade || data.className || data.studentNo) ? `<div style="color:#64748b;font-size:12px;margin-top:2px;">${[data.grade && `${esc(data.grade)}级`, data.className, data.studentNo && `学号 ${esc(data.studentNo)}`].filter(Boolean).join(" · ")}</div>` : ""}` : "")}
      ${bar("技能特长 / SKILLS", skills.length ? skillTags(skills, "#f1f5f9", "#cbd5e1", "#334155") : "")}
      ${bar("实践经历 / EXPERIENCE", hasContent(data.experiences) ? data.experiences.filter((i) => i.title || i.detail).map((i) => itemBlock(i, "#1e293b")).join("") : "")}
      ${bar("项目经历 / PROJECTS", hasContent(data.projects) ? data.projects.filter((i) => i.title || i.detail).map((i) => itemBlock(i, "#1e293b")).join("") : "")}
      ${bar("荣誉奖项 / HONORS", hasContent(data.awards, true) ? data.awards.filter((i) => i.title).map((i) => itemBlock(i, "#1e293b")).join("") : "")}
      </div></div>`;
    return doc(body);
  },
};

export const BUILTIN_TEMPLATES: ResumeTemplate[] = [classic, modern, compact];

export const DEFAULT_TEMPLATE_ID = "classic";

/* ---------- 自定义模板（占位符替换） ---------- */

export const TEMPLATE_PLACEHOLDERS = [
  "{{姓名}}",
  "{{手机}}",
  "{{邮箱}}",
  "{{出生日期}}",
  "{{专业}}",
  "{{年级}}",
  "{{班级}}",
  "{{学号}}",
  "{{学校}}",
  "{{在校时间}}",
  "{{个人概述}}",
  "{{技能标签}}",
  "{{实践经历}}",
  "{{项目经历}}",
  "{{荣誉奖项}}",
  "{{头像URL}}",
] as const;

function defaultItemHtml(accent = "#2563eb"): (it: RenderItem) => string {
  return (it) => itemBlock(it, accent);
}

/**
 * 将自定义 HTML 模板中的 {{占位符}} 替换为简历内容。
 * 未出现的占位符直接不渲染；未知占位符保持原样（便于排查）。
 */
export function renderCustomTemplate(
  templateHtml: string,
  data: RenderData,
  avatarUrl: string | null,
): string {
  const skills = splitSkills(data.skillsText);
  const item = defaultItemHtml();

  const map: Record<string, string> = {
    "{{姓名}}": esc(data.name || ""),
    "{{手机}}": esc(data.phone),
    "{{邮箱}}": esc(data.email),
    "{{出生日期}}": esc(data.birthDate),
    "{{专业}}": esc(data.major),
    "{{年级}}": esc(data.grade),
    "{{班级}}": esc(data.className),
    "{{学号}}": esc(data.studentNo),
    "{{学校}}": esc(data.school),
    "{{在校时间}}": esc(data.period),
    "{{个人概述}}": data.summary.trim() ? `<p style="white-space:pre-wrap;">${esc(data.summary)}</p>` : "",
    "{{技能标签}}": skillTags(skills, "#fafafa", "#d4d4d8", "#3f3f46"),
    "{{实践经历}}": data.experiences.filter((i) => i.title || i.detail).map(item).join(""),
    "{{项目经历}}": data.projects.filter((i) => i.title || i.detail).map(item).join(""),
    "{{荣誉奖项}}": data.awards.filter((i) => i.title).map(item).join(""),
    "{{头像URL}}": avatarUrl ? esc(avatarUrl) : "",
  };

  let out = templateHtml;
  for (const [token, value] of Object.entries(map)) {
    out = out.split(token).join(value);
  }
  return out;
}

/** 校验模板文件是否含占位符 */
export function looksLikeTemplate(html: string): boolean {
  return TEMPLATE_PLACEHOLDERS.some((p) => html.includes(p));
}
