import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import JobMatcher from "@/components/jobs/job-matcher";

export default async function JobsPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("major, grade, skills")
    .eq("id", data.user.id)
    .single();

  if (!profile) redirect("/login");

  // 年级（如 2023级）推算默认毕业届别（四年制 → +4），学员可在表单里改
  const gradeYear = profile.grade?.match(/(\d{4})/)?.[1];
  const defaultGraduationYear = gradeYear ? Number(gradeYear) + 4 : new Date().getFullYear() + 1;

  return (
    <JobMatcher
      defaultKeywords={profile.skills?.length ? profile.skills.slice(0, 3).join(" ") : ""}
      defaultCity=""
      defaultGraduationYear={defaultGraduationYear}
    />
  );
}
