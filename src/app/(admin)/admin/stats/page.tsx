import { createClient } from "@/lib/supabase/server";
import type { PointRecord, Profile } from "@/lib/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Award, CalendarDays, Camera, Coins, Shapes, UserRound, Users } from "lucide-react";

export default async function AdminStatsPage() {
  const supabase = await createClient();

  const [
    { data: members },
    { data: participants },
    { data: awards },
    { data: works },
    { data: photos },
    { data: activities },
    { data: pointRecords },
  ] = await Promise.all([
    supabase.from("profiles").select("*").order("created_at", { ascending: true }),
    supabase.from("activity_participants").select("user_id"),
    supabase.from("awards").select("user_id, level"),
    supabase.from("works").select("user_id"),
    supabase.from("activity_photos").select("uploaded_by"),
    supabase.from("activities").select("type"),
    supabase.from("point_records").select("user_id, points, category"),
  ]);

  const activityList = (activities ?? []) as { type: string | null }[];
  const normalCount = activityList.filter((a) => (a.type ?? "活动") === "活动").length;
  const contestCount = activityList.filter((a) => a.type === "竞赛").length;

  // 积分聚合：每人 活动/竞赛/获奖 三类小计与总分
  const pointsByUser = new Map<string, { activity: number; contest: number; award: number }>();
  ((pointRecords ?? []) as Pick<PointRecord, "user_id" | "points" | "category">[]).forEach((r) => {
    const acc = pointsByUser.get(r.user_id) ?? { activity: 0, contest: 0, award: 0 };
    if (r.category === "活动") acc.activity += r.points;
    else if (r.category === "竞赛") acc.contest += r.points;
    else acc.award += r.points;
    pointsByUser.set(r.user_id, acc);
  });

  const allAccounts = (members ?? []) as Profile[];
  // 管理员不是学员：学员统计只计 role = member 的账号
  const memberList = allAccounts.filter((m) => m.role === "member");
  const adminCount = allAccounts.length - memberList.length;
  const byUser = <T extends { user_id?: string | null; uploaded_by?: string | null }>(
    rows: T[] | null,
    key: "user_id" | "uploaded_by",
  ) => {
    const map = new Map<string, number>();
    (rows ?? []).forEach((r) => {
      const id = r[key];
      if (id) map.set(id, (map.get(id) ?? 0) + 1);
    });
    return map;
  };

  const participated = byUser(participants, "user_id");
  const awarded = byUser(awards, "user_id");
  const worked = byUser(works, "user_id");
  const photoed = byUser(photos, "uploaded_by");

  const totalCards = [
    { label: "学员人数", value: memberList.length, icon: Users },
    { label: "活动", value: normalCount, icon: CalendarDays },
    { label: "竞赛", value: contestCount, icon: CalendarDays },
    { label: "报名人次", value: participants?.length ?? 0, icon: UserRound },
    { label: "获奖记录", value: awards?.length ?? 0, icon: Award },
    { label: "作品数量", value: works?.length ?? 0, icon: Shapes },
    { label: "上传照片", value: photos?.length ?? 0, icon: Camera },
  ];

  const national = (awards ?? []).filter((a) => a.level === "国家级").length;
  const provincial = (awards ?? []).filter((a) => a.level === "省级").length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">数据统计</h2>
        <p className="text-sm text-muted-foreground">
          工作室整体数据与每位学员的贡献汇总（管理员账号 {adminCount} 个，不计入学员统计）
        </p>
      </div>

      {/* 总计卡片 */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {totalCards.map((card) => (
          <Card key={card.label}>
            <CardContent className="flex items-center gap-3 p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <card.icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs text-muted-foreground">{card.label}</p>
                <p className="text-xl font-semibold">{card.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* 获奖级别小计 */}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-muted-foreground">获奖级别分布：</span>
        <Badge>国家级 {national}</Badge>
        <Badge variant="secondary">省级 {provincial}</Badge>
        <Badge variant="outline">
          市级/校级 {(awards?.length ?? 0) - national - provincial}
        </Badge>
      </div>

      {/* 成员维度统计 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">学员贡献明细</CardTitle>
          <CardDescription>仅统计学员账号（管理员不计入），按加入时间排序</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>学员</TableHead>
                  <TableHead>学号</TableHead>
                  <TableHead>专业</TableHead>
                  <TableHead className="text-center">参加活动</TableHead>
                  <TableHead className="text-center">获奖</TableHead>
                  <TableHead className="text-center">作品</TableHead>
                  <TableHead className="text-center">上传照片</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {memberList.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                      暂无成员
                    </TableCell>
                  </TableRow>
                ) : (
                  memberList.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell>
                        <span className="flex items-center gap-2">
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={m.avatar_url ?? undefined} alt={m.name ?? ""} />
                            <AvatarFallback className="text-xs">
                              {m.name?.slice(0, 1) ?? "?"}
                            </AvatarFallback>
                          </Avatar>
                          <span className="font-medium">{m.name ?? "未设置"}</span>
                          {m.role === "admin" && <Badge variant="secondary">管理员</Badge>}
                        </span>
                      </TableCell>
                      <TableCell>{m.student_no ?? "—"}</TableCell>
                      <TableCell className="max-w-40 truncate">{m.major ?? "—"}</TableCell>
                      <TableCell className="text-center">{participated.get(m.id) ?? 0}</TableCell>
                      <TableCell className="text-center">{awarded.get(m.id) ?? 0}</TableCell>
                      <TableCell className="text-center">{worked.get(m.id) ?? 0}</TableCell>
                      <TableCell className="text-center">{photoed.get(m.id) ?? 0}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* 学员积分排行 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Coins className="h-4 w-4 text-primary" />
            学员积分排行
          </CardTitle>
          <CardDescription>
            按总积分降序；参加活动/竞赛、获奖自动发分，规则值可在「积分设置」中调整
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>排名</TableHead>
                  <TableHead>学员</TableHead>
                  <TableHead className="text-center">活动积分</TableHead>
                  <TableHead className="text-center">竞赛积分</TableHead>
                  <TableHead className="text-center">获奖积分</TableHead>
                  <TableHead className="text-center">总积分</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(() => {
                  const rows = memberList
                    .map((m) => {
                      const p = pointsByUser.get(m.id) ?? { activity: 0, contest: 0, award: 0 };
                      return { member: m, ...p, total: p.activity + p.contest + p.award };
                    })
                    .sort((a, b) => b.total - a.total);
                  if (rows.length === 0) {
                    return (
                      <TableRow>
                        <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                          暂无成员
                        </TableCell>
                      </TableRow>
                    );
                  }
                  return rows.map((row, idx) => (
                    <TableRow key={row.member.id}>
                      <TableCell className="w-12 text-muted-foreground">
                        {idx === 0 && row.total > 0 ? "🥇" : idx === 1 && row.total > 0 ? "🥈" : idx === 2 && row.total > 0 ? "🥉" : idx + 1}
                      </TableCell>
                      <TableCell>
                        <span className="flex items-center gap-2">
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={row.member.avatar_url ?? undefined} alt={row.member.name ?? ""} />
                            <AvatarFallback className="text-xs">
                              {row.member.name?.slice(0, 1) ?? "?"}
                            </AvatarFallback>
                          </Avatar>
                          <span className="font-medium">{row.member.name ?? "未设置"}</span>
                        </span>
                      </TableCell>
                      <TableCell className="text-center">{row.activity}</TableCell>
                      <TableCell className="text-center">{row.contest}</TableCell>
                      <TableCell className="text-center">{row.award}</TableCell>
                      <TableCell className="text-center font-semibold">{row.total}</TableCell>
                    </TableRow>
                  ));
                })()}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
