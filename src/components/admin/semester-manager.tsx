"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Pencil, Plus, Star, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Semester } from "@/lib/types";
import { Button } from "@/components/ui/button";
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const semesterSchema = z.object({
  name: z.string().min(1, "请输入学期名称").regex(/^\d{4}-\d{4}-[12]$/, "格式如 2025-2026-1"),
  start_date: z.string().optional(),
  end_date: z.string().optional(),
});

type SemesterFormValues = z.infer<typeof semesterSchema>;

export default function SemesterManager({ semesters }: { semesters: Semester[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Semester | null>(null);
  const [saving, setSaving] = useState(false);

  const form = useForm<SemesterFormValues>({
    resolver: zodResolver(semesterSchema),
  });

  function openCreate() {
    setEditing(null);
    form.reset({ name: "", start_date: "", end_date: "" });
    setOpen(true);
  }

  function openEdit(s: Semester) {
    setEditing(s);
    form.reset({
      name: s.name,
      start_date: s.start_date ?? "",
      end_date: s.end_date ?? "",
    });
    setOpen(true);
  }

  async function onSubmit(values: SemesterFormValues) {
    setSaving(true);
    try {
      const supabase = createClient();
      const payload = {
        name: values.name,
        start_date: values.start_date || null,
        end_date: values.end_date || null,
      };
      const { error } = editing
        ? await supabase.from("semesters").update(payload).eq("id", editing.id)
        : await supabase.from("semesters").insert(payload);
      if (error) {
        toast.error("保存失败：" + error.message);
        return;
      }
      toast.success(editing ? "学期已更新" : "学期已创建");
      setOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function markCurrent(s: Semester) {
    const supabase = createClient();
    // 先取消所有当前标记，再设置目标学期
    const { error: clearErr } = await supabase
      .from("semesters")
      .update({ is_current: false })
      .eq("is_current", true);
    if (clearErr) {
      toast.error("操作失败：" + clearErr.message);
      return;
    }
    const { error } = await supabase
      .from("semesters")
      .update({ is_current: true })
      .eq("id", s.id);
    if (error) {
      toast.error("操作失败：" + error.message);
      return;
    }
    toast.success(`已将 ${s.name} 设为当前学期`);
    router.refresh();
  }

  async function removeSemester(s: Semester) {
    if (!confirm(`确定删除学期「${s.name}」吗？`)) return;
    const supabase = createClient();
    const { error } = await supabase.from("semesters").delete().eq("id", s.id);
    if (error) {
      toast.error("删除失败：" + error.message);
      return;
    }
    toast.success("学期已删除");
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">维护学期列表，成员在资料中可选择所属学期</p>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          新增学期
        </Button>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>学期</TableHead>
              <TableHead>起止日期</TableHead>
              <TableHead>状态</TableHead>
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {semesters.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                  暂无学期，请先创建
                </TableCell>
              </TableRow>
            ) : (
              semesters.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {s.start_date && s.end_date ? `${s.start_date} ~ ${s.end_date}` : "—"}
                  </TableCell>
                  <TableCell>
                    {s.is_current ? (
                      <span className="inline-flex items-center gap-1 text-sm text-primary">
                        <Star className="h-3.5 w-3.5 fill-current" />
                        当前学期
                      </span>
                    ) : (
                      <span className="text-sm text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      {!s.is_current && (
                        <Button size="sm" variant="ghost" onClick={() => void markCurrent(s)}>
                          设为当前
                        </Button>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="编辑"
                        onClick={() => openEdit(s)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="删除"
                        onClick={() => void removeSemester(s)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "编辑学期" : "新增学期"}</DialogTitle>
            <DialogDescription>学期名称格式如 2025-2026-1</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>学期名称 *</FormLabel>
                    <FormControl>
                      <Input placeholder="2025-2026-2" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="start_date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>开始日期</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="end_date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>结束日期</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormDescription>可选</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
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
