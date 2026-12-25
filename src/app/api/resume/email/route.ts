import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import nodemailer from "nodemailer";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  // 仅登录用户可发
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  // 优先使用学员个人设置，其次回退到服务器环境变量
  const { data: cfg } = await supabase
    .from("user_settings")
    .select("smtp_host,smtp_port,smtp_user,smtp_pass,smtp_from")
    .eq("user_id", data.user.id)
    .maybeSingle();

  const host = cfg?.smtp_host || process.env.SMTP_HOST;
  const port = Number(cfg?.smtp_port ?? process.env.SMTP_PORT ?? 465);
  const user = cfg?.smtp_user || process.env.SMTP_USER;
  const pass = cfg?.smtp_pass || process.env.SMTP_PASS;
  const from = cfg?.smtp_from || process.env.SMTP_FROM || user;

  if (!host || !user || !pass) {
    return NextResponse.json(
      {
        error:
          "邮件发送未配置：请到「设置」页填写邮箱发送参数（SMTP 服务器、端口、发件邮箱、授权码）",
      },
      { status: 503 },
    );
  }

  let body: { to?: string; subject?: string; html?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求体格式错误" }, { status: 400 });
  }

  const to = (body.to ?? "").trim();
  const subject = (body.subject ?? "").trim();
  const html = body.html ?? "";

  if (!EMAIL_RE.test(to)) {
    return NextResponse.json({ error: "收件邮箱格式不正确" }, { status: 400 });
  }
  if (!subject) {
    return NextResponse.json({ error: "邮件主题不能为空" }, { status: 400 });
  }
  if (!html || html.length > 200_000) {
    return NextResponse.json({ error: "邮件内容为空或超出大小限制" }, { status: 400 });
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from: from ?? user,
      to,
      subject,
      html,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "发送失败";
    console.error("[resume/email]", message);
    return NextResponse.json({ error: "发送失败：" + message }, { status: 502 });
  }
}
