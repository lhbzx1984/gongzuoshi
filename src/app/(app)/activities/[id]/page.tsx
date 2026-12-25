import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CalendarDays, MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { Activity, ActivityParticipant, ActivityPhoto } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import PhotoUploader from "@/components/photo-uploader";
import ParticipateButton from "@/components/participate-button";

export default async function ActivityDetailPage({
  params,
}: PageProps<"/activities/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const [{ data: activity }, { data: profile }] = await Promise.all([
    supabase
      .from("activities")
      .select("*, semester:semesters(name)")
      .eq("id", id)
      .single(),
    supabase.from("profiles").select("role").eq("id", auth.user.id).single(),
  ]);

  if (!activity) notFound();
  const [{ data: photos }, { data: participants }] = await Promise.all([
    supabase
      .from("activity_photos")
      .select("*")
      .eq("activity_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("activity_participants")
      .select("*, profile:profiles(name, avatar_url)")
      .eq("activity_id", id)
      .order("created_at", { ascending: true }),
  ]);

  const isAdmin = profile?.role === "admin";
  const act = activity as Activity & { semester: { name: string } | null };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div>
        <Link
          href="/activities"
          className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          返回活动列表
        </Link>
        {act.cover_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={act.cover_url}
            alt={act.title}
            className="mb-6 aspect-video w-full rounded-xl border object-cover"
          />
        )}
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Badge variant={act.type === "竞赛" ? "default" : "secondary"}>
            {act.type ?? "活动"}
          </Badge>
          {act.title}
        </h1>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {act.semester && <Badge variant="secondary">{act.semester.name}</Badge>}
          <Badge variant="outline" className="gap-1">
            <CalendarDays className="h-3 w-3" />
            {act.activity_date ?? "时间待定"}
          </Badge>
          {act.location && (
            <Badge variant="outline" className="gap-1">
              <MapPin className="h-3 w-3" />
              {act.location}
            </Badge>
          )}
        </div>
        {act.description && (
          <Card className="mt-6">
            <CardContent className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
              {act.description}
            </CardContent>
          </Card>
        )}
      </div>

      {/* 报名参加 */}
      <ParticipateButton
        activityId={id}
        userId={auth.user.id}
        participants={(participants ?? []) as (ActivityParticipant & {
          profile: { name: string | null; avatar_url: string | null } | null;
        })[]}
      />

      <div className="space-y-4">
        <h2 className="text-lg font-semibold">活动照片</h2>
        <PhotoUploader
          activityId={id}
          userId={auth.user.id}
          photos={(photos ?? []) as ActivityPhoto[]}
          deletablePhotoIds={(photos ?? [])
            .filter((p) => isAdmin || p.uploaded_by === auth.user!.id)
            .map((p) => p.id)}
        />
      </div>
    </div>
  );
}
