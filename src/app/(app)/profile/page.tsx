import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Semester } from "@/lib/types";
import ProfileForm from "@/components/profile-form";

export default async function ProfilePage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const [{ data: profile }, { data: semesters }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", data.user.id).single(),
    supabase.from("semesters").select("*").order("name", { ascending: false }),
  ]);

  if (!profile) redirect("/login");

  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">我的资料</h1>
      <p className="text-sm text-muted-foreground">完善个人信息，展示在工作台上</p>
      <div className="pt-4">
        <ProfileForm
          profile={profile as Profile}
          semesters={(semesters ?? []) as Semester[]}
        />
      </div>
    </div>
  );
}
