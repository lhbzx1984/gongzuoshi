"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Loader2, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Work } from "@/lib/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

interface WorkWallProps {
  works: (Work & {
    profile: { id: string; name: string | null; avatar_url: string | null } | null;
  })[];
  isAdmin: boolean;
}

export default function WorkWall({ works, isAdmin }: WorkWallProps) {
  const router = useRouter();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleDelete(work: Work) {
    if (!confirm(`确定删除作品「${work.title}」吗？（管理员操作，将同时删除作品配图）`)) return;
    setDeletingId(work.id);
    try {
      const supabase = createClient();
      if (work.image_url) {
        const marker = "/works/";
        const idx = work.image_url.indexOf(marker);
        if (idx >= 0) {
          const objectPath = decodeURIComponent(
            work.image_url.slice(idx + marker.length).split("?")[0],
          );
          await supabase.storage.from("works").remove([objectPath]);
        }
      }
      const { error } = await supabase.from("works").delete().eq("id", work.id);
      if (error) {
        alert("删除失败：" + error.message);
        return;
      }
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  }

  if (works.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">暂无作品</p>;
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {works.map((work) => (
        <div key={work.id} className="overflow-hidden rounded-lg border">
          {work.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={work.image_url}
              alt={work.title}
              className="aspect-video w-full object-cover"
            />
          ) : (
            <div className="flex aspect-video w-full items-center justify-center bg-muted text-muted-foreground">
              暂无配图
            </div>
          )}
          <div className="space-y-2 p-4">
            <p className="truncate font-medium">{work.title}</p>
            {work.description && (
              <p className="line-clamp-2 text-xs text-muted-foreground">
                {work.description}
              </p>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
                <Avatar className="h-6 w-6">
                  <AvatarImage src={work.profile?.avatar_url ?? undefined} />
                  <AvatarFallback className="text-xs">
                    {work.profile?.name?.slice(0, 1) ?? "?"}
                  </AvatarFallback>
                </Avatar>
                <span className="truncate">{work.profile?.name ?? "成员"}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                {work.link && (
                  <a
                    href={work.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-xs text-primary hover:underline"
                  >
                    <ExternalLink className="h-3 w-3" />
                    查看
                  </a>
                )}
                {isAdmin && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    aria-label="删除作品"
                    disabled={deletingId === work.id}
                    onClick={() => handleDelete(work)}
                  >
                    {deletingId === work.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-destructive" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    )}
                  </Button>
                )}
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
