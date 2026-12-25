"use client";

import { useEffect, useState } from "react";
import { KeyRound, Loader2, Mail, Save, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

export interface SettingsValues {
  llm_base_url: string;
  llm_model_id: string;
  llm_api_key: string;
  smtp_host: string;
  smtp_port: number;
  smtp_user: string;
  smtp_pass: string;
  smtp_from: string;
}

const EMPTY: SettingsValues = {
  llm_base_url: "",
  llm_model_id: "",
  llm_api_key: "",
  smtp_host: "",
  smtp_port: 465,
  smtp_user: "",
  smtp_pass: "",
  smtp_from: "",
};

export default function SettingsForm({ userId }: { userId: string }) {
  const supabase = createClient();
  const [values, setValues] = useState<SettingsValues>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from("user_settings")
        .select("llm_base_url,llm_model_id,llm_api_key,smtp_host,smtp_port,smtp_user,smtp_pass,smtp_from")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) {
        toast.error("读取设置失败：" + error.message);
      } else if (data) {
        setValues({ ...EMPTY, ...data } as SettingsValues);
      }
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  function set<K extends keyof SettingsValues>(key: K, value: SettingsValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
  }

  async function handleSave() {
    setSaving(true);
    const payload = {
      user_id: userId,
      ...values,
      smtp_port: Number(values.smtp_port) || 465,
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase
      .from("user_settings")
      .upsert(payload, { onConflict: "user_id" });
    setSaving(false);
    if (error) {
      toast.error("保存失败：" + error.message);
      return;
    }
    toast.success("设置已保存");
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        正在加载设置…
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4" />
            简历生成 · 大模型设置
          </CardTitle>
          <CardDescription>
            用于简历 AI 润色。填写 OpenAI 兼容接口三要素（如 DeepSeek、通义千问、SiliconFlow 等）
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label>Base URL</Label>
            <Input
              placeholder="例如 https://api.deepseek.com/v1"
              value={values.llm_base_url}
              onChange={(e) => set("llm_base_url", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Model ID</Label>
            <Input
              placeholder="例如 deepseek-chat、qwen-plus"
              value={values.llm_model_id}
              onChange={(e) => set("llm_model_id", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>API Key</Label>
            <Input
              type="password"
              placeholder="sk-…"
              value={values.llm_api_key}
              onChange={(e) => set("llm_api_key", e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Mail className="h-4 w-4" />
            简历邮件发送 · SMTP 设置
          </CardTitle>
          <CardDescription>
            QQ 邮箱：设置 → 账户 → 开启 SMTP 服务，获取 16 位授权码填入密码框
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
            <div className="space-y-1.5">
              <Label>SMTP 服务器</Label>
              <Input
                placeholder="例如 smtp.qq.com"
                value={values.smtp_host}
                onChange={(e) => set("smtp_host", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>端口</Label>
              <Input
                type="number"
                value={values.smtp_port}
                onChange={(e) => set("smtp_port", Number(e.target.value))}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>发件邮箱账号</Label>
            <Input
              placeholder="例如 yourname@qq.com"
              value={values.smtp_user}
              onChange={(e) => set("smtp_user", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>
              <KeyRound className="mr-1 inline h-3 w-3" />
              SMTP 授权码 / 密码
            </Label>
            <Input
              type="password"
              placeholder="QQ 邮箱填 16 位授权码"
              value={values.smtp_pass}
              onChange={(e) => set("smtp_pass", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>发件人显示名（可选）</Label>
            <Input
              placeholder="留空则使用发件邮箱账号"
              value={values.smtp_from}
              onChange={(e) => set("smtp_from", e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <Separator />

      <div className="flex items-center gap-3">
        <Button onClick={handleSave} disabled={saving}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          保存设置
        </Button>
        <p className="text-xs text-muted-foreground">
          密钥仅本人可见（行级安全隔离），保存在数据库中随账号走
        </p>
      </div>
    </div>
  );
}
