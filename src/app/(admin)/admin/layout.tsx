import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AdminShell, { type AdminUser } from "@/components/admin-shell";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  // 认证与角色校验放到 Suspense 内按请求时渲染
  return (
    <Suspense fallback={<LayoutFallback />}>
      <AdminLayoutInner>{children}</AdminLayoutInner>
    </Suspense>
  );
}

async function AdminLayoutInner({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("name, avatar_url, role")
    .eq("id", data.user.id)
    .single();

  if (profile?.role !== "admin") redirect("/dashboard");

  const user: AdminUser = {
    email: data.user.email ?? "",
    name: profile.name ?? data.user.email ?? "管理员",
    avatarUrl: profile.avatar_url ?? null,
  };

  return <AdminShell user={user}>{children}</AdminShell>;
}

function LayoutFallback() {
  return (
    <div className="flex min-h-screen flex-1 items-center justify-center bg-zinc-50 text-sm text-zinc-500">
      加载中…
    </div>
  );
}
