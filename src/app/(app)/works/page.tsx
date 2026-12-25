import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Semester, Work } from "@/lib/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import WorkManager from "@/components/work-manager";
import WorkWall from "@/components/work-wall";

export default async function WorksPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const [{ data: allWorks }, { data: myWorks }, { data: semesters }, { data: myProfile }] =
    await Promise.all([
      supabase
        .from("works")
        .select("*, profile:profiles(id, name, avatar_url)")
        .order("created_at", { ascending: false }),
      supabase
        .from("works")
        .select("*")
        .eq("user_id", auth.user.id)
        .order("created_at", { ascending: false }),
      supabase.from("semesters").select("*").order("name", { ascending: false }),
      supabase.from("profiles").select("role").eq("id", auth.user.id).single(),
    ]);

  const isAdmin = (myProfile?.role as string | undefined) === "admin";

  const works = (allWorks ?? []) as (Work & {
    profile: { id: string; name: string | null; avatar_url: string | null } | null;
  })[];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">作品展示</h1>
        <p className="text-sm text-muted-foreground">工作室成员的项目与作品集</p>
      </div>

      {/* 作品墙 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">作品墙</CardTitle>
          <CardDescription>全体成员上传的作品</CardDescription>
        </CardHeader>
        <CardContent>
          <WorkWall works={works} isAdmin={isAdmin} />
        </CardContent>
      </Card>

      {/* 我的作品管理 */}
      <WorkManager
        userId={auth.user.id}
        works={(myWorks ?? []) as Work[]}
        semesters={(semesters ?? []) as Semester[]}
      />
    </div>
  );
}
