"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ImagePlus, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Semester, Work } from "@/lib/types";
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

const workSchema = z.object({
  title: z.string().min(1, "请输入作品名称"),
  description: z.string().optional(),
  link: z.string().optional(),
  semester_id: z.string().optional(),
});

type WorkFormValues = z.infer<typeof workSchema>;

export default function WorkManager({
  userId,
  works,
  semesters,
}: {
  userId: string;
  works: Work[];
  semesters: Semester[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Work | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const form = useForm<WorkFormValues>({
    resolver: zodResolver(workSchema),
  });

  function openCreate() {
    setEditing(null);
    setImageFile(null);
    setImageUrl(null);
    form.reset({ title: "", description: "", link: "", semester_id: "" });
    setOpen(true);
  }

  function openEdit(work: Work) {
    setEditing(work);
    setImageFile(null);
    setImageUrl(work.image_url);
    form.reset({
      title: work.title,
      description: work.description ?? "",
      link: work.link ?? "",
      semester_id: work.semester_id ?? "",
    });
    setOpen(true);
  }

  async function uploadImage(): Promise<string | null> {
    if (!imageFile) return imageUrl;
    const supabase = createClient();
    const ext = imageFile.name.split(".").pop() ?? "png";
    const path = `${userId}/work-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage.from("works").upload(path, imageFile, {
      upsert: false,
    });
    if (error) {
      toast.error("作品图片上传失败：" + error.message);
      return null;
    }
    const { data } = supabase.storage.from("works").getPublicUrl(path);
    return data.publicUrl;
  }

  async function onSubmit(values: WorkFormValues) {
    setSaving(true);
    try {
      const supabase = createClient();
      const image = await uploadImage();
      if (imageFile && !image) return;

      const payload = {
        title: values.title,
        description: values.description || null,
        link: values.link || null,
        semester_id: values.semester_id || null,
        image_url: image,
      };

      const { error } = editing
        ? await supabase.from("works").update(payload).eq("id", editing.id)
        : await supabase.from("works").insert({ ...payload, user_id: userId });

      if (error) {
        toast.error("保存失败：" + error.message);
        return;
      }
      toast.success(editing ? "作品已更新" : "作品已上传");
      setOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(work: Work) {
    if (!confirm(`确定删除作品「${work.title}」吗？`)) return;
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
      toast.error("删除失败：" + error.message);
      return;
    }
    toast.success("作品已删除");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">我的作品</CardTitle>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          上传作品
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {works.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            暂无作品，点击右上角上传你的第一个作品
          </p>
        ) : (
          works.map((work) => (
            <div key={work.id} className="flex items-center gap-3 rounded-lg border p-3">
              {work.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={work.image_url}
                  alt={work.title}
                  className="h-14 w-20 shrink-0 rounded-md border object-cover"
                />
              ) : (
                <span className="flex h-14 w-20 shrink-0 items-center justify-center rounded-md border bg-muted text-muted-foreground">
                  <ImagePlus className="h-5 w-5" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{work.title}</p>
                <p className="text-xs text-muted-foreground">
                  {semesters.find((s) => s.id === work.semester_id)?.name ?? "未分学期"}
                </p>
              </div>
              <Button size="icon" variant="ghost" aria-label="编辑" onClick={() => openEdit(work)}>
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                aria-label="删除"
                onClick={() => void handleDelete(work)}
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
            <DialogTitle>{editing ? "编辑作品" : "上传作品"}</DialogTitle>
            <DialogDescription>展示你的项目、设计、文章等成果</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>作品名称 *</FormLabel>
                    <FormControl>
                      <Input placeholder="如：校园二手交易小程序" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>作品介绍</FormLabel>
                    <FormControl>
                      <Textarea rows={3} placeholder="作品简介、技术栈、亮点等" {...field} />
                    </FormControl>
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
              <FormField
                control={form.control}
                name="link"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>作品链接</FormLabel>
                    <FormControl>
                      <Input placeholder="https://...（在线演示 / 仓库地址，可选）" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="space-y-2">
                <span className="text-sm font-medium">作品封面图</span>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setImageFile(file);
                      setImageUrl(URL.createObjectURL(file));
                    }
                    e.target.value = "";
                  }}
                />
                {imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={imageUrl} alt="封面预览" className="h-36 rounded-md border object-cover" />
                ) : (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex h-24 w-full items-center justify-center gap-2 rounded-md border border-dashed text-sm text-muted-foreground hover:bg-muted/50"
                  >
                    <ImagePlus className="h-4 w-4" />
                    选择作品图片
                  </button>
                )}
                {imageUrl && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
                    更换图片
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
