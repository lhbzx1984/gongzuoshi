"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ImagePlus, Pencil, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Activity, Semester } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const activitySchema = z.object({
  title: z.string().min(1, "请输入标题"),
  type: z.enum(["活动", "竞赛"]),
  description: z.string().optional(),
  activity_date: z.string().optional(),
  location: z.string().optional(),
  semester_id: z.string().optional(),
});

type ActivityFormValues = z.infer<typeof activitySchema>;

export default function ActivityManager({
  userId,
  activities,
  semesters,
}: {
  userId: string;
  activities: Activity[];
  semesters: Semester[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Activity | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const form = useForm<ActivityFormValues>({
    resolver: zodResolver(activitySchema),
  });

  function openCreate() {
    setEditing(null);
    setCoverFile(null);
    setCoverUrl(null);
    form.reset({ title: "", type: "活动", description: "", activity_date: "", location: "", semester_id: "" });
    setOpen(true);
  }

  function openEdit(act: Activity) {
    setEditing(act);
    setCoverFile(null);
    setCoverUrl(act.cover_url);
    form.reset({
      title: act.title,
      type: act.type ?? "活动",
      description: act.description ?? "",
      activity_date: act.activity_date ?? "",
      location: act.location ?? "",
      semester_id: act.semester_id ?? "",
    });
    setOpen(true);
  }

  async function uploadCover(): Promise<string | null> {
    if (coverFile) {
      const supabase = createClient();
      const ext = coverFile.name.split(".").pop() ?? "jpg";
      const path = `${userId}/cover-${Date.now()}.${ext}`;
      const { error } = await supabase.storage
        .from("activity-photos")
        .upload(path, coverFile, { upsert: true });
      if (error) {
        toast.error("封面图上传失败：" + error.message);
        return null;
      }
      const { data } = supabase.storage.from("activity-photos").getPublicUrl(path);
      return data.publicUrl;
    }
    return coverUrl;
  }

  async function onSubmit(values: ActivityFormValues) {
    setSaving(true);
    try {
      const supabase = createClient();
      const cover = await uploadCover();
      if (coverFile && !cover) return;

      const payload = {
        title: values.title,
        type: values.type,
        description: values.description || null,
        activity_date: values.activity_date || null,
        location: values.location || null,
        semester_id: values.semester_id || null,
        cover_url: cover,
      };

      const { error } = editing
        ? await supabase.from("activities").update(payload).eq("id", editing.id)
        : await supabase.from("activities").insert({ ...payload, created_by: userId });

      if (error) {
        toast.error("保存失败：" + error.message);
        return;
      }
      toast.success(editing ? "活动已更新" : "活动已发布");
      setOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(act: Activity) {
    if (!confirm(`确定删除活动「${act.title}」吗？相关照片也会一并删除。`)) return;
    const supabase = createClient();
    const { error } = await supabase.from("activities").delete().eq("id", act.id);
    if (error) {
      toast.error("删除失败：" + error.message);
      return;
    }
    toast.success("活动已删除");
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">发布和管理工作室活动，成员可在活动页上传照片</p>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          发布活动
        </Button>
      </div>

      <div className="space-y-3">
        {activities.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              暂无活动，点击右上角发布
            </CardContent>
          </Card>
        ) : (
          activities.map((act) => (
            <Card key={act.id}>
              <CardContent className="flex items-center gap-4">
                <div className="h-16 w-24 shrink-0 overflow-hidden rounded-md border bg-muted">
                  {act.cover_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={act.cover_url} alt={act.title} className="h-full w-full object-cover" />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 truncate font-medium">
                    <Badge variant={act.type === "竞赛" ? "default" : "secondary"}>
                      {act.type ?? "活动"}
                    </Badge>
                    {act.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {act.activity_date ?? "时间待定"} ·{" "}
                    {semesters.find((s) => s.id === act.semester_id)?.name ?? "未分学期"}
                    {act.location ? ` · ${act.location}` : ""}
                  </p>
                </div>
                <Button size="icon" variant="ghost" aria-label="编辑" onClick={() => openEdit(act)}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="ghost" aria-label="删除" onClick={() => void handleDelete(act)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "编辑活动" : "发布活动"}</DialogTitle>
            <DialogDescription>活动将展示在工作室活动页</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>活动标题 *</FormLabel>
                    <FormControl>
                      <Input placeholder="如：新成员见面会" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="activity_date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>活动日期</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="location"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>地点</FormLabel>
                      <FormControl>
                        <Input placeholder="如：实验楼 305" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>类型</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="活动">活动</SelectItem>
                          <SelectItem value="竞赛">竞赛</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="semester_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>所属学期</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="选择学期" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {semesters.map((s) => (
                            <SelectItem key={s.id} value={s.id}>
                              {s.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>活动介绍</FormLabel>
                    <FormControl>
                      <Textarea rows={4} placeholder="活动内容、安排等" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="space-y-2">
                <span className="text-sm font-medium">封面图</span>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setCoverFile(file);
                      setCoverUrl(URL.createObjectURL(file));
                    }
                    e.target.value = "";
                  }}
                />
                {coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={coverUrl} alt="封面预览" className="h-32 rounded-md border object-cover" />
                ) : (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex h-24 w-full items-center justify-center gap-2 rounded-md border border-dashed text-sm text-muted-foreground hover:bg-muted/50"
                  >
                    <ImagePlus className="h-4 w-4" />
                    选择封面图
                  </button>
                )}
                {coverUrl && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
                    更换封面
                  </Button>
                )}
              </div>
              <DialogFooter>
                <Button type="submit" disabled={saving}>
                  {saving ? "保存中…" : "保存"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
