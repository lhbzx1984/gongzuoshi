import { createClient } from "@/lib/supabase/server";
import type { WorkWithUser } from "@/lib/types";
import WorksManager from "@/components/admin/works-manager";

export default async function AdminWorksPage() {
  const supabase = await createClient();
  const { data: works } = await supabase
    .from("works")
    .select("*, profile:profiles(id, name, avatar_url)")
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">作品管理</h1>
        <p className="text-sm text-muted-foreground">
          全体成员上传的作品；演示或违规内容可在此直接删除
        </p>
      </div>
      <WorksManager works={(works ?? []) as WorkWithUser[]} />
    </div>
  );
}
