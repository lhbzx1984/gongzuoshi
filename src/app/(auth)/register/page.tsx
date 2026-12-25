"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import SetupGuide from "@/components/setup-guide";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    inviteCode: "",
    name: "",
    email: "",
    password: "",
    confirm: "",
  });
  const [loading, setLoading] = useState(false);
  const [needsConfirm, setNeedsConfirm] = useState(false);

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (form.password.length < 6) {
      toast.error("密码至少 6 位");
      return;
    }
    if (form.password !== form.confirm) {
      toast.error("两次输入的密码不一致");
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();

      // 1. 校验邀请码
      const { data: check, error: checkErr } = await supabase.rpc("validate_invite", {
        p_code: form.inviteCode.trim(),
      });
      if (checkErr || !check?.valid) {
        toast.error(check?.reason ?? "邀请码无效");
        return;
      }

      // 2. 注册账号（姓名写入 metadata，触发器自动建档）
      const { data, error } = await supabase.auth.signUp({
        email: form.email.trim(),
        password: form.password,
        options: { data: { name: form.name.trim() } },
      });
      if (error) {
        toast.error("注册失败：" + error.message);
        return;
      }

      if (!data.session) {
        // 邮箱验证未关闭：保存邀请码，验证登录后自动消费
        localStorage.setItem("pendingInviteCode", form.inviteCode.trim());
        setNeedsConfirm(true);
        return;
      }

      // 3. 消费邀请码，写入角色
      const { data: consumed } = await supabase.rpc("consume_invite", {
        p_code: form.inviteCode.trim(),
      });
      if (consumed && !consumed.ok) {
        toast.error(consumed.reason as string);
      }

      toast.success("注册成功，欢迎加入 Weave Lab！");
      router.push("/profile");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  if (!isSupabaseConfigured()) return <SetupGuide />;

  if (needsConfirm) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>注册成功</CardTitle>
          <CardDescription>
            我们已向 {form.email} 发送验证邮件，请查收并完成验证后登录。
            登录后系统会自动使用你的邀请码完成角色绑定。
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Button asChild className="w-full">
            <Link href="/login">前往登录</Link>
          </Button>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>注册</CardTitle>
        <CardDescription>需要管理员发放的邀请码才能注册</CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="inviteCode">邀请码</Label>
            <Input
              id="inviteCode"
              placeholder="请输入管理员发放的邀请码"
              value={form.inviteCode}
              onChange={(e) => set("inviteCode", e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="name">姓名</Label>
            <Input
              id="name"
              placeholder="你的真实姓名"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">邮箱</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={(e) => set("email", e.target.value)}
              autoComplete="email"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">密码</Label>
            <Input
              id="password"
              type="password"
              value={form.password}
              onChange={(e) => set("password", e.target.value)}
              autoComplete="new-password"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm">确认密码</Label>
            <Input
              id="confirm"
              type="password"
              value={form.confirm}
              onChange={(e) => set("confirm", e.target.value)}
              autoComplete="new-password"
            />
          </div>
        </CardContent>
        <CardFooter className="mt-6 flex flex-col gap-3">
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "注册中…" : "注册"}
          </Button>
          <p className="text-sm text-muted-foreground">
            已有账号？
            <Link href="/login" className="ml-1 font-medium text-primary hover:underline">
              直接登录
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
