"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Award,
  Briefcase,
  FileText,
  GraduationCap,
  ImagePlus,
  Loader2,
  Mail,
  Printer,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  Wrench,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  BUILTIN_TEMPLATES,
  DEFAULT_TEMPLATE_ID,
  looksLikeTemplate,
  renderCustomTemplate,
  TEMPLATE_PLACEHOLDERS,
  type RenderData,
} from "@/lib/resume-templates";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";

export interface ResumeSeed {
  email: string;
  name: string;
  studentNo: string;
  birthDate: string;
  major: string;
  grade: string;
  className: string;
  skills: string[];
  works: ResumeItemSeed[];
  awards: ResumeItemSeed[];
  activities: ResumeItemSeed[];
}

interface ResumeItemSeed {
  title: string;
  date: string;
  detail: string;
  link: string;
}

interface ResumeItem {
  id: string;
  title: string;
  date: string;
  detail: string;
  link: string;
}

interface ResumeData {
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
  experiences: ResumeItem[];
  projects: ResumeItem[];
  awards: ResumeItem[];
}

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

function seedToItems(list: ResumeItemSeed[]): ResumeItem[] {
  return list.map((it) => ({ id: uid(), ...it }));
}

function buildResume(seed: ResumeSeed): ResumeData {
  return {
    name: seed.name,
    email: seed.email,
    phone: "",
    birthDate: seed.birthDate,
    major: seed.major,
    grade: seed.grade,
    className: seed.className,
    studentNo: seed.studentNo,
    school: "",
    period: "",
    summary: "",
    skillsText: seed.skills.join("、"),
    experiences: seedToItems(seed.activities),
    projects: seedToItems(seed.works),
    awards: seedToItems(seed.awards),
  };
}

/* ---------------- 编辑器子组件 ---------------- */

function ItemEditor({
  items,
  onChange,
  showLink,
  addLabel,
}: {
  items: ResumeItem[];
  onChange: (next: ResumeItem[]) => void;
  showLink?: boolean;
  addLabel: string;
}) {
  function update(id: string, patch: Partial<ResumeItem>) {
    onChange(items.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }

  return (
    <div className="space-y-3">
      {items.map((it) => (
        <div key={it.id} className="space-y-2 rounded-lg border p-3">
          <div className="flex gap-2">
            <Input
              value={it.title}
              placeholder="标题"
              onChange={(e) => update(it.id, { title: e.target.value })}
            />
            <Input
              value={it.date}
              placeholder="日期 如 2025.06"
              className="w-36 shrink-0"
              onChange={(e) => update(it.id, { date: e.target.value })}
            />
          </div>
          <Textarea
            value={it.detail}
            placeholder="描述（可多行）"
            rows={2}
            onChange={(e) => update(it.id, { detail: e.target.value })}
          />
          {showLink && (
            <Input
              value={it.link}
              placeholder="作品链接（可选）"
              onChange={(e) => update(it.id, { link: e.target.value })}
            />
          )}
          <div className="flex justify-end">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs text-muted-foreground hover:text-destructive"
              onClick={() => onChange(items.filter((x) => x.id !== it.id))}
            >
              删除此条
            </Button>
          </div>
        </div>
      ))}
      <Button
        variant="outline"
        size="sm"
        className="w-full border-dashed"
        onClick={() =>
          onChange([...items, { id: uid(), title: "", date: "", detail: "", link: "" }])
        }
      >
        + {addLabel}
      </Button>
    </div>
  );
}

/* ---------------- 主组件 ---------------- */

export default function ResumeBuilder({
  seed,
  userId,
  initialAvatarUrl,
  isAdmin,
}: {
  seed: ResumeSeed;
  userId: string;
  initialAvatarUrl: string | null;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const initial = useMemo(() => buildResume(seed), [seed]);
  const [data, setData] = useState<ResumeData>(initial);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [mailOpen, setMailOpen] = useState(false);
  const [mailTo, setMailTo] = useState("");
  const [mailSubject, setMailSubject] = useState("");
  const [sending, setSending] = useState(false);
  const [polishing, setPolishing] = useState(false);

  // 模板状态：内置 id 或 custom:<文件名>
  const [templateId, setTemplateId] = useState<string>(DEFAULT_TEMPLATE_ID);
  const [customTemplates, setCustomTemplates] = useState<string[]>([]);
  const [customHtml, setCustomHtml] = useState<Record<string, string>>({});
  const [uploadingTpl, setUploadingTpl] = useState(false);
  const [tplUploadingInput, setTplUploadingInput] = useState<HTMLInputElement | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  function patch(p: Partial<ResumeData>) {
    setData((d) => ({ ...d, ...p }));
  }

  /* ---------- 头像 ---------- */

  async function handleAvatarChange(file: File) {
    if (!file.type.startsWith("image/")) {
      toast.error("请选择图片文件");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("图片不能超过 5MB");
      return;
    }
    setUploadingAvatar(true);
    try {
      const ext = (file.name.split(".").pop() ?? "jpg").toLowerCase();
      const path = `${userId}/avatar-${Date.now()}.${ext}`;
      const { error } = await supabase.storage
        .from("avatars")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (error) {
        toast.error("头像上传失败：" + error.message);
        return;
      }
      const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
      const url = pub.publicUrl;
      const { error: updateErr } = await supabase
        .from("profiles")
        .update({ avatar_url: url })
        .eq("id", userId);
      if (updateErr) {
        toast.error("头像已上传，但保存到资料失败：" + updateErr.message);
        return;
      }
      setAvatarUrl(url);
      router.refresh();
      toast.success("头像已更新");
    } catch {
      toast.error("头像上传异常，请重试");
    } finally {
      setUploadingAvatar(false);
    }
  }

  /* ---------- 自定义模板 ---------- */

  async function loadCustomTemplates() {
    const { data: files, error } = await supabase.storage
      .from("resume-templates")
      .list("", { limit: 100, sortBy: { column: "name", order: "asc" } });
    if (error) {
      // 桶未创建（迁移未执行）等情况：静默降级，仅内置模板可用
      if (!error.message.includes("not found") && !error.message.includes(" Bucket")) {
        console.warn("模板列表读取失败：", error.message);
      }
      setCustomTemplates([]);
      return;
    }
    setCustomTemplates(
      (files ?? [])
        .filter((f: { name: string }) => f.name.toLowerCase().endsWith(".html"))
        .map((f: { name: string }) => f.name),
    );
  }

  async function ensureCustomHtml(name: string): Promise<string | null> {
    if (customHtml[name]) return customHtml[name];
    const { data: pub } = supabase.storage.from("resume-templates").getPublicUrl(name);
    try {
      const res = await fetch(pub.publicUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      setCustomHtml((m) => ({ ...m, [name]: text }));
      return text;
    } catch {
      toast.error("模板文件读取失败：" + name);
      return null;
    }
  }

  async function handleTemplateUpload(file: File) {
    if (!file.name.toLowerCase().endsWith(".html") && !file.name.toLowerCase().endsWith(".htm")) {
      toast.error("请上传 .html 模板文件");
      return;
    }
    if (file.size > 512 * 1024) {
      toast.error("模板文件不能超过 512KB");
      return;
    }
    setUploadingTpl(true);
    try {
      const text = await file.text();
      if (!looksLikeTemplate(text)) {
        toast.error(
          "模板中未找到占位符。至少需要包含 {{姓名}} 等占位符之一，可在「上传模板」区查看说明或下载示例模板",
        );
        return;
      }
      const safeName = file.name.replace(/[\\/#?&=%]+/g, "_");
      const { error } = await supabase.storage
        .from("resume-templates")
        .upload(safeName, text, { contentType: "text/html", upsert: true });
      if (error) {
        toast.error("模板上传失败：" + error.message);
        return;
      }
      setCustomHtml((m) => ({ ...m, [safeName]: text }));
      await loadCustomTemplates();
      toast.success(`模板「${safeName.replace(/\.html?$/i, "")}」已上传，所有人可用`);
    } catch {
      toast.error("模板上传异常，请重试");
    } finally {
      setUploadingTpl(false);
    }
  }

  async function handleTemplateDelete(name: string) {
    const { error } = await supabase.storage.from("resume-templates").remove([name]);
    if (error) {
      toast.error("删除失败：" + error.message);
      return;
    }
    setCustomTemplates((list) => list.filter((n) => n !== name));
    setCustomHtml((m) => {
      const next = { ...m };
      delete next[name];
      return next;
    });
    if (templateId === "custom:" + name) setTemplateId(DEFAULT_TEMPLATE_ID);
    toast.success("模板已删除");
  }

  useEffect(() => {
    void loadCustomTemplates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- 渲染 ---------- */

  const currentHtml = useMemo((): string | null => {
    if (templateId.startsWith("custom:")) {
      const name = templateId.slice("custom:".length);
      const html = customHtml[name];
      if (!html) return null;
      return renderCustomTemplate(html, data as RenderData, avatarUrl);
    }
    const tpl = BUILTIN_TEMPLATES.find((t) => t.id === templateId) ?? BUILTIN_TEMPLATES[0];
    return tpl.render(data as RenderData, avatarUrl);
  }, [templateId, customHtml, data, avatarUrl]);

  function generateAndPreview() {
    if (!data.name.trim()) {
      toast.error("请先填写姓名，再生成简历");
      return;
    }
    setGenerated(true);
    setTimeout(() => {
      previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
    toast.success("简历已生成，右侧可预览、切换模板、打印或邮件发送");
  }

  function handlePrint() {
    if (!currentHtml) {
      toast.error("简历内容尚未生成");
      return;
    }
    // 用独立新窗口打印：iframe.contentWindow.print() 在部分浏览器会退回外层
    // 文档导致样式丢失；新窗口是完整独立文档，样式必然生效
    const win = window.open("", "_blank", "width=860,height=980");
    if (!win) {
      toast.error("浏览器拦截了打印窗口，请允许本站弹出窗口后重试");
      return;
    }
    win.document.open();
    win.document.write(currentHtml);
    win.document.close();
    const printWhenReady = () => {
      // 等头像等外部图片加载完成再打印，避免图片缺失
      const imgs = Array.from(win.document.images);
      Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((res) => {
                img.onload = () => res();
                img.onerror = () => res();
              }),
        ),
      ).then(() => {
        win.focus();
        win.print();
      });
    };
    if (win.document.readyState === "complete") {
      printWhenReady();
    } else {
      win.addEventListener("load", printWhenReady, { once: true });
    }
  }

  /* ---------- AI 润色 ---------- */

  async function polishSummary() {
    setPolishing(true);
    try {
      const resp = await fetch("/api/resume/ai-polish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          summary: data.summary,
          resume: {
            专业: data.major,
            年级: data.grade,
            技能: data.skillsText,
            实践经历: data.experiences.map((x) => `${x.title}（${x.date}）：${x.detail}`),
            项目经历: data.projects.map((x) => `${x.title}：${x.detail}`),
            荣誉奖项: data.awards.map((x) => `${x.title}（${x.date}）`),
          },
        }),
      });
      const json = await resp.json();
      if (!resp.ok) {
        toast.error(json.error ?? "AI 润色失败");
        return;
      }
      patch({ summary: json.text });
      toast.success("概述已由 AI 润色，可继续手动调整");
    } catch {
      toast.error("网络异常，AI 润色失败");
    } finally {
      setPolishing(false);
    }
  }

  /* ---------- 邮件 ---------- */

  async function handleSend() {
    if (!mailTo.trim()) {
      toast.error("请填写收件邮箱");
      return;
    }
    if (!currentHtml) {
      toast.error("简历内容尚未生成");
      return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/resume/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: mailTo.trim(),
          subject: mailSubject.trim() || `${data.name || "我的"} - 个人简历`,
          html: currentHtml,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok && json.ok) {
        toast.success("简历已发送到 " + mailTo.trim());
        setMailOpen(false);
      } else {
        toast.error(json.error ?? "发送失败");
      }
    } catch {
      toast.error("网络错误，请稍后重试");
    } finally {
      setSending(false);
    }
  }

  const selectedTplName =
    templateId.startsWith("custom:")
      ? templateId.slice("custom:".length).replace(/\.html?$/i, "")
      : (BUILTIN_TEMPLATES.find((t) => t.id === templateId)?.name ?? "");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <FileText className="h-5 w-5" />
            毕业简历生成
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            已自动带入你的资料、工作室活动、项目与获奖记录；上传头像、选择模板，一键生成即可预览
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={generateAndPreview}>
            <Sparkles className="mr-1 h-4 w-4" />
            一键生成简历并预览
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
        {/* 左：编辑区 */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">基本信息</CardTitle>
              <CardDescription>来自个人资料，可补充手机号、上传头像</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-4">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border bg-muted">
                  {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={avatarUrl} alt="头像" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
                      无头像
                    </div>
                  )}
                  {uploadingAvatar && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                      <Loader2 className="h-5 w-5 animate-spin text-white" />
                    </div>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={uploadingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                  >
                    <ImagePlus className="mr-1.5 h-4 w-4" />
                    {avatarUrl ? "更换头像" : "上传头像"}
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    支持 JPG/PNG，5MB 以内；同时保存到个人资料
                  </p>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleAvatarChange(f);
                      e.target.value = "";
                    }}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>姓名</Label>
                  <Input value={data.name} onChange={(e) => patch({ name: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>手机</Label>
                  <Input
                    value={data.phone}
                    placeholder="请填写"
                    onChange={(e) => patch({ phone: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>邮箱</Label>
                  <Input value={data.email} onChange={(e) => patch({ email: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>出生日期</Label>
                  <Input
                    value={data.birthDate}
                    onChange={(e) => patch({ birthDate: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>专业</Label>
                  <Input value={data.major} onChange={(e) => patch({ major: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>年级 / 班级</Label>
                  <div className="flex gap-2">
                    <Input
                      value={data.grade}
                      className="w-1/2"
                      onChange={(e) => patch({ grade: e.target.value })}
                    />
                    <Input
                      value={data.className}
                      className="w-1/2"
                      onChange={(e) => patch({ className: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <GraduationCap className="h-4 w-4" />
                教育背景
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>学校</Label>
                <Input
                  value={data.school}
                  placeholder="学校名称"
                  onChange={(e) => patch({ school: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>在校时间</Label>
                <Input
                  value={data.period}
                  placeholder="如 2022.09 – 2026.06"
                  onChange={(e) => patch({ period: e.target.value })}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4" />
                个人概述与技能
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label>个人概述</Label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={polishSummary}
                    disabled={polishing}
                  >
                    {polishing ? (
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Wand2 className="mr-1.5 h-3.5 w-3.5" />
                    )}
                    {polishing ? "AI 润色中…" : "AI 润色"}
                  </Button>
                </div>
                <Textarea
                  rows={3}
                  value={data.summary}
                  placeholder="一两句话介绍自己的方向、优势与求职意向，可点击右上角「AI 润色」自动生成"
                  onChange={(e) => patch({ summary: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>技能特长（用顿号或逗号分隔）</Label>
                <Textarea
                  rows={2}
                  value={data.skillsText}
                  placeholder="Figma、React、Python…"
                  onChange={(e) => patch({ skillsText: e.target.value })}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Briefcase className="h-4 w-4" />
                实践经历（来自工作室活动）
              </CardTitle>
              <CardDescription>可修改措辞，使其更像简历经历</CardDescription>
            </CardHeader>
            <CardContent>
              <ItemEditor
                items={data.experiences}
                onChange={(next) => patch({ experiences: next })}
                addLabel="添加经历"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Wrench className="h-4 w-4" />
                项目经历（来自作品展示）
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ItemEditor
                items={data.projects}
                onChange={(next) => patch({ projects: next })}
                showLink
                addLabel="添加项目"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Award className="h-4 w-4" />
                荣誉奖项
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ItemEditor
                items={data.awards}
                onChange={(next) => patch({ awards: next })}
                addLabel="添加奖项"
              />
            </CardContent>
          </Card>

          {isAdmin && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Upload className="h-4 w-4" />
                  上传简历模板（管理员）
                </CardTitle>
                <CardDescription>
                  上传 .html 模板（512KB 内），上传后所有学员均可选用。模板中可用占位符：
                  {TEMPLATE_PLACEHOLDERS.join(" ")}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={uploadingTpl}
                    onClick={() => tplUploadingInput?.click()}
                  >
                    {uploadingTpl ? (
                      <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="mr-1.5 h-4 w-4" />
                    )}
                    选择模板文件上传
                  </Button>
                  <a
                    href="/resume-template-example.html"
                    download
                    className="inline-flex h-8 items-center rounded-md border px-3 text-xs hover:bg-muted"
                  >
                    下载示例模板
                  </a>
                  <input
                    ref={setTplUploadingInput}
                    type="file"
                    accept=".html,.htm"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleTemplateUpload(f);
                      e.target.value = "";
                    }}
                  />
                </div>
                {customTemplates.length > 0 && (
                  <div className="space-y-1.5">
                    {customTemplates.map((name) => (
                      <div
                        key={name}
                        className="flex items-center justify-between rounded-md border px-3 py-1.5 text-sm"
                      >
                        <span className="truncate">{name.replace(/\.html?$/i, "")}</span>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-muted-foreground hover:text-destructive"
                          onClick={() => void handleTemplateDelete(name)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* 右：生成与预览 */}
        <div className="space-y-3 lg:sticky lg:top-6 lg:self-start" ref={previewRef}>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <Select value={templateId} onValueChange={setTemplateId}>
              <SelectTrigger className="w-56">
                <SelectValue placeholder="选择简历模板" />
              </SelectTrigger>
              <SelectContent>
                {BUILTIN_TEMPLATES.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}（{t.desc}）
                  </SelectItem>
                ))}
                {customTemplates.map((name) => (
                  <SelectItem key={name} value={"custom:" + name}>
                    自定义：{name.replace(/\.html?$/i, "")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {generated && currentHtml && (
              <>
                <Button variant="outline" size="sm" onClick={handlePrint}>
                  <Printer className="mr-1 h-4 w-4" />
                  打印 / 导出 PDF
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    setMailSubject(`${data.name || "我的"} - 个人简历`);
                    setMailOpen(true);
                  }}
                >
                  <Mail className="mr-1 h-4 w-4" />
                  邮件发送
                </Button>
              </>
            )}
          </div>

          {!generated ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center rounded-lg border border-dashed bg-muted/30 p-10 text-center">
              <FileText className="h-10 w-10 text-muted-foreground/50" />
              <p className="mt-3 text-sm text-muted-foreground">
                填写完左侧信息后，点击「一键生成简历并预览」
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                当前模板：{selectedTplName}；生成后可随时切换模板重新预览
              </p>
            </div>
          ) : !currentHtml ? (
            <div className="flex min-h-[420px] items-center justify-center rounded-lg border border-dashed p-10 text-sm text-muted-foreground">
              {templateId.startsWith("custom:")
                ? "自定义模板内容加载中…"
                : "模板加载中…"}
            </div>
          ) : (
            <iframe
              ref={iframeRef}
              title="简历预览"
              srcDoc={currentHtml}
              className="h-[900px] w-full rounded-lg border bg-white shadow-sm"
            />
          )}
        </div>
      </div>

      <Dialog open={mailOpen} onOpenChange={setMailOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>邮件发送简历</DialogTitle>
            <DialogDescription>
              简历将以 HTML 邮件正文发送（当前模板：{selectedTplName}），收件方可直接查看
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label htmlFor="mail-to">收件邮箱</Label>
              <Input
                id="mail-to"
                type="email"
                placeholder="hr@company.com"
                value={mailTo}
                onChange={(e) => setMailTo(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mail-subject">邮件主题</Label>
              <Input
                id="mail-subject"
                value={mailSubject}
                onChange={(e) => setMailSubject(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMailOpen(false)}>
              取消
            </Button>
            <Button onClick={handleSend} disabled={sending}>
              {sending ? "发送中…" : "发送"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Separator className="opacity-0" />
    </div>
  );
}
