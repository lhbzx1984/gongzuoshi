import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import SetupGuide from "@/components/setup-guide";
import AppShell, { type CurrentUser } from "@/components/app-shell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured()) return <SetupGuide />;

  // 认证与用户信息放到 Suspense 内按请求时渲染
  return (
    <Suspense fallback={<LayoutFallback />}>
      <AppLayoutInner>{children}</AppLayoutInner>
    </Suspense>
  );
}

async function AppLayoutInner({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("name, avatar_url, role")
    .eq("id", data.user.id)
    .single();

  const user: CurrentUser = {
    email: data.user.email ?? "",
    name: profile?.name ?? data.user.email ?? "成员",
    avatarUrl: profile?.avatar_url ?? null,
    role: profile?.role === "admin" ? "admin" : "member",
  };

  return <AppShell user={user}>{children}</AppShell>;
}

function LayoutFallback() {
  return (
    <div className="flex min-h-screen flex-1 items-center justify-center text-sm text-muted-foreground">
      加载中…
    </div>
  );
}
