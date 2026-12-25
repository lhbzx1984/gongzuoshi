import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import SettingsForm from "@/components/settings/settings-form";

export const metadata = { title: "设置 · Weave Lab" };

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login?next=/settings");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">设置</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          配置简历生成的大模型对接与邮件发送参数，保存后立即生效
        </p>
      </div>
      <div className="max-w-2xl">
        <SettingsForm userId={data.user.id} />
      </div>
    </div>
  );
}
