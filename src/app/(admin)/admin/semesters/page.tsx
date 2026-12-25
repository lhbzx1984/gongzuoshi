import { createClient } from "@/lib/supabase/server";
import type { Semester } from "@/lib/types";
import SemesterManager from "@/components/admin/semester-manager";

export default async function AdminSemestersPage() {
  const supabase = await createClient();
  const { data: semesters } = await supabase
    .from("semesters")
    .select("*")
    .order("name", { ascending: false });

  return <SemesterManager semesters={(semesters ?? []) as Semester[]} />;
}
