"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Loader2, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { WorkWithUser } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function WorksManager({ works }: { works: WorkWithUser[] }) {
  const router = useRouter();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleDelete(work: WorkWithUser) {
    if (!confirm(`确定删除作品「${work.title}」吗？（将同时删除作品配图，不可恢复）`)) return;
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

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">全部作品（{works.length}）</CardTitle>
        <CardDescription>管理员可删除任意成员的作品，删除后不可恢复</CardDescription>
      </CardHeader>
      <CardContent>
        {works.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">暂无作品</p>
        ) : (
          <div className="space-y-3">
            {works.map((work) => (
              <div
                key={work.id}
                className="flex items-center gap-3 rounded-lg border p-3"
              >
                {work.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={work.image_url}
                    alt={work.title}
                    className="h-14 w-24 shrink-0 rounded-md object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-24 shrink-0 items-center justify-center rounded-md bg-muted text-xs text-muted-foreground">
                    暂无配图
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="truncate font-medium">{work.title}</p>
                  {work.description && (
                    <p className="line-clamp-1 text-xs text-muted-foreground">
                      {work.description}
                    </p>
                  )}
                  <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="secondary" className="font-normal">
                      {work.profile?.name ?? "未知成员"}
                    </Badge>
                    <span>
                      上传于{" "}
                      {work.created_at
                        ? new Date(work.created_at).toLocaleDateString("zh-CN")
                        : "—"}
                    </span>
                    {work.link && (
                      <a
                        href={work.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-primary hover:underline"
                      >
                        <ExternalLink className="h-3 w-3" />
                        作品链接
                      </a>
                    )}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`删除作品 ${work.title}`}
                  disabled={deletingId === work.id}
                  onClick={() => handleDelete(work)}
                >
                  {deletingId === work.id ? (
                    <Loader2 className="h-4 w-4 animate-spin text-destructive" />
                  ) : (
                    <Trash2 className="h-4 w-4 text-destructive" />
                  )}
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
