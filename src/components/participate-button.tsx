"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Loader2, UserPlus, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { ActivityParticipant } from "@/lib/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

export default function ParticipateButton({
  activityId,
  userId,
  participants,
}: {
  activityId: string;
  userId: string;
  participants: (ActivityParticipant & {
    profile: { name: string | null; avatar_url: string | null } | null;
  })[];
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const joined = participants.some((p) => p.user_id === userId);

  async function toggle() {
    setLoading(true);
    try {
      const supabase = createClient();
      if (joined) {
        if (!confirm("确定取消参加这场活动吗？")) return;
        const { error } = await supabase
          .from("activity_participants")
          .delete()
          .eq("activity_id", activityId)
          .eq("user_id", userId);
        if (error) {
          toast.error("操作失败：" + error.message);
          return;
        }
        toast.success("已取消参加");
      } else {
        const { error } = await supabase.from("activity_participants").insert({
          activity_id: activityId,
          user_id: userId,
        });
        if (error) {
          toast.error("报名失败：" + error.message);
          return;
        }
        toast.success("报名成功，期待你在活动中的表现！");
      }
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          已参加 <span className="font-semibold text-foreground">{participants.length}</span> 人
        </p>
        <Button
          variant={joined ? "outline" : "default"}
          onClick={() => void toggle()}
          disabled={loading}
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : joined ? (
            <X className="h-4 w-4" />
          ) : (
            <UserPlus className="h-4 w-4" />
          )}
          {joined ? "取消参加" : "参加"}
        </Button>
      </div>
      {participants.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {participants.map((p) => (
            <span
              key={p.id}
              className="flex items-center gap-1.5 rounded-full bg-muted py-1 pl-1 pr-3 text-xs"
            >
              <Avatar className="h-6 w-6">
                <AvatarImage src={p.profile?.avatar_url ?? undefined} />
                <AvatarFallback className="text-[10px]">
                  {p.profile?.name?.slice(0, 1) ?? "?"}
                </AvatarFallback>
              </Avatar>
              {p.profile?.name ?? "成员"}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
