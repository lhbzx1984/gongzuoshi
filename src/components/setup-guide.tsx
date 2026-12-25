import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

const steps = [
  {
    title: "注册 Supabase 并新建项目",
    body: "访问 supabase.com 免费注册，创建一个新项目（区域建议选 Singapore，延迟更低）。",
  },
  {
    title: "执行数据库脚本",
    body: "在项目 Dashboard → SQL Editor 中，依次粘贴执行 supabase/schema.sql 与 supabase/seed.sql 两个脚本。",
  },
  {
    title: "关闭邮箱验证",
    body: "Project Settings → Authentication → Sign In / Providers，关闭 Confirm email 开关，让邀请码注册后直接登录。",
  },
  {
    title: "配置环境变量",
    body: "Project Settings → API 中复制 Project URL 和 anon public key，把 .env.local.example 复制为 .env.local 并填入这两项，然后重启开发服务器。",
  },
];

export default function SetupGuide() {
  return (
    <div className="flex min-h-screen flex-1 items-center justify-center p-6">
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <CardTitle className="text-xl">先完成 Supabase 配置，系统即可运行</CardTitle>
          <CardDescription>
            检测到尚未配置 Supabase 环境变量。按以下 4 步操作后重新启动项目。
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {steps.map((step, i) => (
            <div key={i} className="flex gap-4">
              <Badge variant="secondary" className="mt-0.5 h-6 w-6 shrink-0 justify-center rounded-full">
                {i + 1}
              </Badge>
              <div>
                <p className="font-medium">{step.title}</p>
                <p className="text-sm text-muted-foreground">{step.body}</p>
              </div>
            </div>
          ))}
          <Separator />
          <p className="text-sm text-muted-foreground">
            初始管理员邀请码默认为 <code className="rounded bg-muted px-1 py-0.5 font-mono">ADMIN-BOOTSTRAP-2026</code>
            （可在 seed.sql 中修改），第一位注册者使用它注册后自动成为管理员。
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
