import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, Coins, Medal, Shapes, Trophy, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { Activity, Award, PointRecord, Profile, Semester } from "@/lib/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const [
    { data: profile },
    { count: memberCount },
    { count: activityCount },
    { count: awardCount },
    { count: workCount },
    { data: recentActivities },
    { data: myAwards },
    { data: myPointRecords },
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", data.user.id).single(),
    supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "member"),
    supabase.from("activities").select("*", { count: "exact", head: true }),
    supabase.from("awards").select("*", { count: "exact", head: true }),
    supabase.from("works").select("*", { count: "exact", head: true }),
    supabase
      .from("activities")
      .select("*, semester:semesters(name)")
      .order("activity_date", { ascending: false })
      .limit(5),
    supabase
      .from("awards")
      .select("*, semester:semesters(name)")
      .eq("user_id", data.user.id)
      .order("award_date", { ascending: false })
      .limit(6),
    supabase
      .from("point_records")
      .select("points, category")
      .eq("user_id", data.user.id),
  ]);

  if (!profile) redirect("/login");
  // 管理员不进学员工作台（服务端兜底，proxy 之外的第二道门）
  if (profile.role === "admin") redirect("/admin");
  const me = profile as Profile;

  // 当前学期：优先个人设置的学期，其次标记为当前的学期
  let currentSemester: Semester | null = null;
  if (me.current_semester_id) {
    const { data: s } = await supabase
      .from("semesters")
      .select("*")
      .eq("id", me.current_semester_id)
      .single();
    currentSemester = s as Semester | null;
  } else {
    const { data: s } = await supabase
      .from("semesters")
      .select("*")
      .eq("is_current", true)
      .single();
    currentSemester = s as Semester | null;
  }

  const stats = [
    { label: "工作室成员", value: memberCount ?? 0, icon: Users, href: "/admin" },
    { label: "累计活动", value: activityCount ?? 0, icon: CalendarDays, href: "/activities" },
    { label: "获奖记录", value: awardCount ?? 0, icon: Trophy, href: "/awards" },
    { label: "作品数量", value: workCount ?? 0, icon: Shapes, href: "/works" },
  ];

  // 我的积分：按类别小计
  const myPoints = { activity: 0, contest: 0, award: 0 };
  ((myPointRecords ?? []) as Pick<PointRecord, "points" | "category">[]).forEach((r) => {
    if (r.category === "活动") myPoints.activity += r.points;
    else if (r.category === "竞赛") myPoints.contest += r.points;
    else myPoints.award += r.points;
  });
  const myTotal = myPoints.activity + myPoints.contest + myPoints.award;

  const infoRows = [
    { label: "学号", value: me.student_no },
    { label: "专业", value: me.major },
    { label: "年级", value: me.grade },
    { label: "班级", value: me.class },
    { label: "学籍", value: me.enrollment_status },
    {
      label: "出生年月",
      value: me.birth_date,
      render: (v: string) =>
        new Date(v).toLocaleDateString("zh-CN", { year: "numeric", month: "long" }),
    },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">工作台</h1>

      {/* 个人信息卡 + 当前学期 */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-2">
          <CardContent className="flex items-start gap-4">
            <Avatar className="h-16 w-16">
              <AvatarImage
                src={me.avatar_url ?? "/illustrations/default-avatar.png"}
                alt={me.name ?? ""}
              />
              <AvatarFallback className="text-xl">{me.name?.slice(0, 1) ?? "?"}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-lg font-semibold">{me.name ?? "未设置姓名"}</h2>
                {me.role === "admin" && <Badge variant="secondary">管理员</Badge>}
              </div>
              <div className="grid gap-x-6 gap-y-1 text-sm text-muted-foreground sm:grid-cols-2">
                {infoRows.map((row) => (
                  <p key={row.label}>
                    <span className="mr-2 text-xs">{row.label}</span>
                    {row.value
                      ? row.render
                        ? row.render(row.value)
                        : row.value
                      : "—"}
                  </p>
                ))}
              </div>
              {me.skills.length > 0 && (
                <>
                  <Separator className="my-2" />
                  <div className="flex flex-wrap gap-1.5">
                    {me.skills.map((skill) => (
                      <Badge key={skill} variant="outline">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>当前学期</CardDescription>
            <CardTitle className="text-2xl">{currentSemester?.name ?? "未设置"}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {currentSemester?.start_date && currentSemester?.end_date
              ? `${currentSemester.start_date} ~ ${currentSemester.end_date}`
              : "可在“我的资料”中选择学期"}
          </CardContent>
        </Card>
      </div>

      {/* 快捷统计 */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href}>
            <Card className="transition-colors hover:bg-muted/50">
              <CardContent className="flex items-center gap-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <stat.icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-2xl font-semibold">{stat.value}</p>
                  <p className="text-sm text-muted-foreground">{stat.label}</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* 我的积分 */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Coins className="h-4 w-4 text-primary" />
                我的积分
              </CardTitle>
              <CardDescription>参加活动/竞赛与获奖自动累积</CardDescription>
            </div>
            <div className="text-right">
              <p className="text-3xl font-bold text-primary">{myTotal}</p>
              <p className="text-xs text-muted-foreground">总积分</p>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Badge>活动积分 {myPoints.activity}</Badge>
            <Badge variant="secondary">竞赛积分 {myPoints.contest}</Badge>
            <Badge variant="outline">获奖积分 {myPoints.award}</Badge>
          </CardContent>
        </Card>

        {/* 工作室活动 */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-base">工作室活动</CardTitle>
              <CardDescription>
                {recentActivities && recentActivities.length > 0
                  ? `最近 ${recentActivities.length} 场活动`
                  : "暂无活动"}
              </CardDescription>
            </div>
            <Link href="/activities" className="text-sm text-primary hover:underline">
              查看全部
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentActivities && recentActivities.length > 0 ? (
              (recentActivities as (Activity & { semester: { name: string } | null })[]).map(
                (act) => (
                  <Link
                    key={act.id}
                    href={`/activities/${act.id}`}
                    className="flex items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <CalendarDays className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{act.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {act.activity_date ?? "待定"} · {act.semester?.name ?? "未分学期"}
                      </p>
                    </div>
                  </Link>
                ),
              )
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">
                暂无活动，期待第一场工作室活动
              </p>
            )}
          </CardContent>
        </Card>

        {/* 我的获奖 */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-base">我的获奖</CardTitle>
              <CardDescription>
                {myAwards && myAwards.length > 0
                  ? `最近 ${myAwards.length} 条获奖记录`
                  : "暂无获奖记录"}
              </CardDescription>
            </div>
            <Link href="/awards" className="text-sm text-primary hover:underline">
              查看全部
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {myAwards && myAwards.length > 0 ? (
              (myAwards as (Award & { semester: { name: string } | null })[]).map((award) => (
                <div
                  key={award.id}
                  className="flex items-center gap-3 rounded-lg border p-3"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
                    <Medal className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{award.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {award.award_date ?? "时间待定"} · {award.semester?.name ?? "未分学期"}
                    </p>
                  </div>
                  <Badge variant="secondary">{award.level}</Badge>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">
                暂无获奖记录，去“获奖荣誉”页添加你的第一个奖项吧
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
