"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ImagePlus, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { AWARD_LEVELS, type Award, type AwardLevel, type Semester } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

const awardSchema = z.object({
  title: z.string().min(1, "请输入奖项名称"),
  level: z.enum(["国家级", "省级", "市级", "校级"]),
  award_date: z.string().optional(),
  semester_id: z.string().optional(),
  description: z.string().optional(),
});

type AwardFormValues = z.infer<typeof awardSchema>;

export default function AwardManager({
  userId,
  awards,
  semesters,
}: {
  userId: string;
  awards: Award[];
  semesters: Semester[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Award | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const form = useForm<AwardFormValues>({
    resolver: zodResolver(awardSchema),
    defaultValues: { level: "校级" },
  });

  function openCreate() {
    setEditing(null);
    setPhotoFile(null);
    setPhotoUrl(null);
    form.reset({ level: "校级" });
    setOpen(true);
  }

  function openEdit(award: Award) {
    setEditing(award);
    setPhotoFile(null);
    setPhotoUrl(award.photo_url);
    form.reset({
      title: award.title,
      level: award.level,
      award_date: award.award_date ?? "",
      semester_id: award.semester_id ?? "",
      description: award.description ?? "",
    });
    setOpen(true);
  }

  async function uploadPhoto(): Promise<string | null> {
    if (photoFile) {
      const supabase = createClient();
      const ext = photoFile.name.split(".").pop() ?? "jpg";
      const path = `${userId}/award-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage
        .from("award-photos")
        .upload(path, photoFile, { upsert: false });
      if (error) {
        toast.error("证书照片上传失败：" + error.message);
        return null;
      }
      const { data } = supabase.storage.from("award-photos").getPublicUrl(path);
      return data.publicUrl;
    }
    return photoUrl;
  }

  async function onSubmit(values: AwardFormValues) {
    setSaving(true);
    try {
      const supabase = createClient();
      const photo = await uploadPhoto();
      if (photoFile && !photo) return;

      const payload = {
        title: values.title,
        level: values.level,
        award_date: values.award_date || null,
        semester_id: values.semester_id || null,
        description: values.description || null,
        photo_url: photo,
      };

      const { error } = editing
        ? await supabase.from("awards").update(payload).eq("id", editing.id)
        : await supabase.from("awards").insert({ ...payload, user_id: userId });

      if (error) {
        toast.error("保存失败：" + error.message);
        return;
      }
      toast.success(editing ? "获奖记录已更新" : "获奖记录已添加");
      setOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(award: Award) {
    if (!confirm(`确定删除获奖记录「${award.title}」吗？`)) return;
    const supabase = createClient();
    if (award.photo_url) {
      const marker = "/award-photos/";
      const idx = award.photo_url.indexOf(marker);
      if (idx >= 0) {
        const objectPath = decodeURIComponent(
          award.photo_url.slice(idx + marker.length).split("?")[0],
        );
        await supabase.storage.from("award-photos").remove([objectPath]);
      }
    }
    const { error } = await supabase.from("awards").delete().eq("id", award.id);
    if (error) {
      toast.error("删除失败：" + error.message);
      return;
    }
    toast.success("获奖记录已删除");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">我的获奖</CardTitle>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          添加获奖
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {awards.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            暂无获奖记录，点击右上角添加
          </p>
        ) : (
          awards.map((award) => (
            <div
              key={award.id}
              className="flex items-center gap-3 rounded-lg border p-3"
            >
              {award.photo_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={award.photo_url}
                  alt={award.title}
                  className="h-14 w-20 shrink-0 rounded-md border object-cover"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{award.title}</p>
                <p className="text-xs text-muted-foreground">
                  {award.award_date ?? "时间待定"} ·{" "}
                  {semesters.find((s) => s.id === award.semester_id)?.name ?? "未分学期"}
                </p>
              </div>
              <Button size="icon" variant="ghost" aria-label="编辑" onClick={() => openEdit(award)}>
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                aria-label="删除"
                onClick={() => void handleDelete(award)}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          ))
        )}
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "编辑获奖" : "添加获奖"}</DialogTitle>
            <DialogDescription>记录你的竞赛与荣誉，可上传证书照片</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>奖项名称 *</FormLabel>
                    <FormControl>
                      <Input placeholder="如：蓝桥杯省赛一等奖" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="level"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>获奖级别</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {AWARD_LEVELS.map((level) => (
                            <SelectItem key={level} value={level}>
                              {level}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="award_date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>获奖日期</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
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
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>获奖说明</FormLabel>
                    <FormControl>
                      <Textarea placeholder="竞赛简介、获奖作品等" rows={3} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="space-y-2">
                <span className="text-sm font-medium">证书照片</span>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setPhotoFile(file);
                      setPhotoUrl(URL.createObjectURL(file));
                    }
                    e.target.value = "";
                  }}
                />
                {photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photoUrl}
                    alt="证书预览"
                    className="h-32 rounded-md border object-cover"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex h-24 w-full items-center justify-center gap-2 rounded-md border border-dashed text-sm text-muted-foreground hover:bg-muted/50"
                  >
                    <ImagePlus className="h-4 w-4" />
                    选择证书照片
                  </button>
                )}
                {photoUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => fileRef.current?.click()}
                  >
                    更换照片
                  </Button>
                )}
              </div>
              <DialogFooter>
                <Button type="submit" disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {saving ? "保存中…" : "保存"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

export type { AwardLevel };
