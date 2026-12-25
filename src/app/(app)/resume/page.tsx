import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ResumeBuilder, { type ResumeSeed } from "@/components/resume/resume-builder";

export default async function ResumePage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const [{ data: profile }, { data: works }, { data: awards }, { data: activities }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("name, student_no, birth_date, major, grade, class, skills, avatar_url, role")
        .eq("id", data.user.id)
        .single(),
      supabase
        .from("works")
        .select("title, description, link, created_at")
        .eq("user_id", data.user.id)
        .order("created_at", { ascending: false })
        .limit(10),
      supabase
        .from("awards")
        .select("title, level, award_date, description")
        .eq("user_id", data.user.id)
        .order("award_date", { ascending: false })
        .limit(10),
      supabase
        .from("activities")
        .select("title, description, activity_date")
        .order("activity_date", { ascending: false })
        .limit(8),
    ]);

  if (!profile) redirect("/login");

  const seed: ResumeSeed = {
    email: data.user.email ?? "",
    name: profile.name ?? "",
    studentNo: profile.student_no ?? "",
    birthDate: profile.birth_date ?? "",
    major: profile.major ?? "",
    grade: profile.grade ?? "",
    className: profile.class ?? "",
    skills: profile.skills ?? [],
    works: (works ?? []).map((w) => ({
      title: w.title,
      date: w.created_at ? w.created_at.slice(0, 10) : "",
      detail: w.description ?? "",
      link: w.link ?? "",
    })),
    awards: (awards ?? []).map((a) => ({
      title: a.title,
      date: a.award_date ?? "",
      detail: [a.level, a.description].filter(Boolean).join("｜"),
      link: "",
    })),
    activities: (activities ?? []).map((a) => ({
      title: a.title,
      date: a.activity_date ?? "",
      detail: a.description ?? "",
      link: "",
    })),
  };

  return (
    <ResumeBuilder
      seed={seed}
      userId={data.user.id}
      initialAvatarUrl={profile.avatar_url ?? null}
      isAdmin={profile.role === "admin"}
    />
  );
}
