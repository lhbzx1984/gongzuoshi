import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Activity, Semester } from "@/lib/types";
import ActivityManager from "@/components/admin/activity-manager";

export default async function AdminActivitiesPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const [{ data: activities }, { data: semesters }] = await Promise.all([
    supabase.from("activities").select("*").order("activity_date", { ascending: false }),
    supabase.from("semesters").select("*").order("name", { ascending: false }),
  ]);

  return (
    <ActivityManager
      userId={auth.user.id}
      activities={(activities ?? []) as Activity[]}
      semesters={(semesters ?? []) as Semester[]}
    />
  );
}
