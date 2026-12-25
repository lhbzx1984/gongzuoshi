import { redirect } from "next/navigation";
import { Medal } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { Award, Semester } from "@/lib/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AwardManager from "@/components/award-manager";

function levelVariant(level: string) {
  switch (level) {
    case "国家级":
      return "default";
    case "省级":
      return "secondary";
    default:
      return "outline";
  }
}

export default async function AwardsPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const [{ data: allAwards }, { data: myAwards }, { data: semesters }] = await Promise.all([
    supabase
      .from("awards")
      .select("*, profile:profiles(id, name, avatar_url, major)")
      .order("award_date", { ascending: false }),
    supabase
      .from("awards")
      .select("*")
      .eq("user_id", auth.user.id)
      .order("award_date", { ascending: false }),
    supabase.from("semesters").select("*").order("name", { ascending: false }),
  ]);

  const honors = (allAwards ?? []) as (Award & {
    profile: { id: string; name: string | null; avatar_url: string | null; major: string | null } | null;
  })[];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">获奖荣誉</h1>
        <p className="text-sm text-muted-foreground">工作室成员的竞赛与荣誉墙</p>
      </div>

      {/* 荣誉墙 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">荣誉墙</CardTitle>
          <CardDescription>全体成员的获奖记录</CardDescription>
        </CardHeader>
        <CardContent>
          {honors.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/illustrations/empty-awards.png"
                alt="暂无获奖记录"
                className="h-44 w-44"
              />
              <p className="text-sm text-muted-foreground">
                荣誉墙还是空的，期待第一位成员录入获奖
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {honors.map((award) => (
                <div key={award.id} className="overflow-hidden rounded-lg border">
                  {award.photo_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={award.photo_url}
                      alt={award.title}
                      className="aspect-video w-full object-cover"
                    />
                  )}
                  <div className="space-y-2 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-medium">{award.title}</p>
                      <Badge variant={levelVariant(award.level) as "default" | "secondary" | "outline"}>
                        {award.level}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Avatar className="h-6 w-6">
                        <AvatarImage src={award.profile?.avatar_url ?? undefined} />
                        <AvatarFallback className="text-xs">
                          {award.profile?.name?.slice(0, 1) ?? "?"}
                        </AvatarFallback>
                      </Avatar>
                      <span>{award.profile?.name ?? "未知成员"}</span>
                    </div>
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Medal className="h-3 w-3" />
                      {award.award_date ?? "时间待定"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 我的获奖管理 */}
      <AwardManager
        userId={auth.user.id}
        awards={(myAwards ?? []) as Award[]}
        semesters={(semesters ?? []) as Semester[]}
      />
    </div>
  );
}
