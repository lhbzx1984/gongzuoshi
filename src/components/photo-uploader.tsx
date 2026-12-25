"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { ActivityPhoto } from "@/lib/types";
import { Button } from "@/components/ui/button";

export default function PhotoUploader({
  activityId,
  userId,
  photos,
  deletablePhotoIds,
}: {
  activityId: string;
  userId: string;
  photos: ActivityPhoto[];
  deletablePhotoIds: string[];
}) {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const canDelete = (photo: ActivityPhoto) => deletablePhotoIds.includes(photo.id);

  async function handleFiles(files: FileList) {
    const images = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (images.length === 0) {
      toast.error("请选择图片文件");
      return;
    }
    setUploading(true);
    try {
      const supabase = createClient();
      for (const file of images) {
        if (file.size > 10 * 1024 * 1024) {
          toast.error(`${file.name} 超过 10MB，已跳过`);
          continue;
        }
        const ext = file.name.split(".").pop() ?? "jpg";
        const path = `${userId}/${activityId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from("activity-photos")
          .upload(path, file, { upsert: false });
        if (uploadErr) {
          toast.error(`上传失败：${uploadErr.message}`);
          continue;
        }
        const { data } = supabase.storage.from("activity-photos").getPublicUrl(path);
        const { error: insertErr } = await supabase.from("activity_photos").insert({
          activity_id: activityId,
          image_url: data.publicUrl,
          uploaded_by: userId,
        });
        if (insertErr) toast.error(`照片记录失败：${insertErr.message}`);
      }
      toast.success("照片上传成功");
      router.refresh();
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function handleDelete(photo: ActivityPhoto) {
    const supabase = createClient();
    // 从 URL 反推存储路径
    const marker = "/activity-photos/";
    const idx = photo.image_url.indexOf(marker);
    if (idx >= 0) {
      const objectPath = decodeURIComponent(
        photo.image_url.slice(idx + marker.length).split("?")[0],
      );
      await supabase.storage.from("activity-photos").remove([objectPath]);
    }
    const { error } = await supabase.from("activity_photos").delete().eq("id", photo.id);
    if (error) {
      toast.error("删除失败：" + error.message);
      return;
    }
    toast.success("照片已删除");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void handleFiles(e.target.files);
        }}
      />
      <Button
        variant="outline"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
      >
        {uploading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            上传中…
          </>
        ) : (
          <>
            <ImagePlus className="h-4 w-4" />
            上传照片
          </>
        )}
      </Button>

      {photos.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {photos.map((photo) => (
            <div
              key={photo.id}
              className="group relative aspect-video overflow-hidden rounded-lg border bg-muted"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.image_url}
                alt="活动照片"
                className="h-full w-full object-cover"
              />
              {canDelete(photo) && (
                <Button
                  size="icon"
                  variant="destructive"
                  className="absolute right-2 top-2 opacity-0 transition-opacity group-hover:opacity-100"
                  onClick={() => void handleDelete(photo)}
                  aria-label="删除照片"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
