import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import SetupGuide from "@/components/setup-guide";

export default async function Home() {
  if (!isSupabaseConfigured()) {
    return <SetupGuide />;
  }

  // 按角色分流：管理员进管理控制台，学员进工作台
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .single();

  redirect(profile?.role === "admin" ? "/admin" : "/dashboard");
}
