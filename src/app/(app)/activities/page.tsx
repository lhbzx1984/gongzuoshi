import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, MapPin, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { Activity } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default async function ActivitiesPage() {
  const supabase = await createClient();
  const [{ data }, { data: profile }] = await Promise.all([
    supabase
      .from("activities")
      .select("*, semester:semesters(name), activity_photos(count), activity_participants(count)")
      .order("activity_date", { ascending: false }),
    supabase.from("profiles").select("role").eq("id", (await supabase.auth.getUser()).data.user!.id).single(),
  ]);

  const isAdmin = profile?.role === "admin";
  const activities = (data ?? []) as (Activity & {
    semester: { name: string } | null;
    activity_photos: { count: number }[];
    activity_participants: { count: number }[];
  })[];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">工作室活动</h1>
          <p className="text-sm text-muted-foreground">工作室的集体活动与照片记录</p>
        </div>
        {isAdmin && (
          <Button asChild>
            <Link href="/admin/activities">
              <Plus className="h-4 w-4" />
              发布活动
            </Link>
          </Button>
        )}
      </div>

      {activities.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/illustrations/empty-activities.png"
              alt="暂无活动"
              className="h-44 w-44"
            />
            <p className="text-muted-foreground">还没有工作室活动，期待第一场集体活动</p>
            {isAdmin && (
              <Button asChild variant="outline" size="sm">
                <Link href="/admin/activities">发布第一场活动</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activities.map((act) => (
            <Link key={act.id} href={`/activities/${act.id}`}>
              <Card className="group h-full overflow-hidden transition-colors hover:bg-muted/50">
                <div className="aspect-video w-full overflow-hidden bg-muted">
                  {act.cover_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={act.cover_url}
                      alt={act.title}
                      className="h-full w-full object-cover transition-transform group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <CalendarDays className="h-8 w-8 text-muted-foreground" />
                    </div>
                  )}
                </div>
                <CardContent className="space-y-2">
                  <h3 className="flex items-center gap-2 truncate font-semibold">
                    <Badge variant={act.type === "竞赛" ? "default" : "secondary"}>
                      {act.type ?? "活动"}
                    </Badge>
                    {act.title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {act.activity_date ?? "时间待定"}
                    </span>
                    {act.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {act.location}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {act.semester && <Badge variant="secondary">{act.semester.name}</Badge>}
                    <Badge variant="outline">{act.activity_photos[0]?.count ?? 0} 张照片</Badge>
                    <Badge variant="outline">{act.activity_participants[0]?.count ?? 0} 人参加</Badge>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
