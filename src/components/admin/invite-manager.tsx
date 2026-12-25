"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Copy, KeyRound, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Invite } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const inviteSchema = z.object({
  role: z.enum(["member", "admin"]),
  start: z.string().min(1, "请选择生效开始时间"),
  end: z.string().min(1, "请选择生效结束时间"),
}).refine((v) => new Date(v.end) > new Date(v.start), {
  message: "结束时间必须晚于开始时间",
  path: ["end"],
});

type InviteFormValues = z.infer<typeof inviteSchema>;

function randomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 8; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `STU-${code}`;
}

function toLocalInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function defaultFormValues() {
  const now = new Date();
  const end = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  return { role: "member" as const, start: toLocalInput(now), end: toLocalInput(end) };
}

function inviteStatus(inv: Invite) {
  const now = new Date();
  if (new Date(inv.starts_at) > now) {
    return { label: "未开始", variant: "outline" as const };
  }
  if (inv.expires_at && new Date(inv.expires_at) < now) {
    return { label: "已过期", variant: "secondary" as const };
  }
  return { label: "生效中", variant: "default" as const };
}

function formatWindow(inv: Invite) {
  const fmt = (s: string | null) => (s ? new Date(s).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");
  return `${fmt(inv.starts_at)} ~ ${inv.expires_at ? fmt(inv.expires_at) : "永久"}`;
}

export default function InviteManager({ invites }: { invites: Invite[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lastCode, setLastCode] = useState<string | null>(null);

  const form = useForm<InviteFormValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: defaultFormValues(),
  });

  async function generate(values: InviteFormValues) {
    setSaving(true);
    try {
      const supabase = createClient();
      const code = randomCode();
      const { error } = await supabase.from("invites").insert({
        code,
        role: values.role,
        starts_at: new Date(values.start).toISOString(),
        expires_at: new Date(values.end).toISOString(),
      });
      if (error) {
        toast.error("生成失败：" + error.message);
        return;
      }
      setLastCode(code);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function copyCode(code: string) {
    await navigator.clipboard.writeText(code);
    toast.success(`已复制邀请码 ${code}`);
  }

  async function removeInvite(inv: Invite) {
    if (!confirm(`确定删除邀请码「${inv.code}」吗？`)) return;
    const supabase = createClient();
    const { error } = await supabase.from("invites").delete().eq("id", inv.id);
    if (error) {
      toast.error("删除失败：" + error.message);
      return;
    }
    toast.success("邀请码已删除");
    router.refresh();
  }

  function openCreate() {
    setLastCode(null);
    form.reset(defaultFormValues());
    setOpen(true);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          时间段内通用：生效窗口内所有注册者凭同一邀请码即可加入，无需一人一码
        </p>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          生成邀请码
        </Button>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>邀请码</TableHead>
              <TableHead>角色</TableHead>
              <TableHead>状态</TableHead>
              <TableHead>生效时间段</TableHead>
              <TableHead>已领人数</TableHead>
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invites.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                  暂无邀请码
                </TableCell>
              </TableRow>
            ) : (
              invites.map((inv) => {
                const status = inviteStatus(inv);
                return (
                  <TableRow key={inv.id}>
                    <TableCell>
                      <span className="font-mono font-medium">{inv.code}</span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={inv.role === "admin" ? "secondary" : "outline"}>
                        {inv.role === "admin" ? "管理员" : "成员"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={status.variant}>{status.label}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatWindow(inv)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {inv.used_count} 人
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="复制邀请码"
                          onClick={() => void copyCode(inv.code)}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="删除"
                          onClick={() => void removeInvite(inv)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>生成邀请码</DialogTitle>
          <DialogDescription>
            生效时间段内，所有用此邀请码注册的人都能加入 Weave Lab，无需一人一码
          </DialogDescription>
          </DialogHeader>
          {lastCode ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-lg border border-dashed p-4">
                <KeyRound className="h-5 w-5 text-primary" />
                <span className="flex-1 font-mono text-xl font-bold tracking-wider">
                  {lastCode}
                </span>
                <Button size="sm" onClick={() => void copyCode(lastCode)}>
                  <Copy className="h-4 w-4" />
                  复制
                </Button>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setLastCode(null)}>
                  再生成一个
                </Button>
                <Button onClick={() => setOpen(false)}>完成</Button>
              </DialogFooter>
            </div>
          ) : (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(generate)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>注册角色</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="member">成员</SelectItem>
                          <SelectItem value="admin">管理员</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="start"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>生效开始时间</FormLabel>
                      <FormControl>
                        <Input type="datetime-local" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="end"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>生效结束时间</FormLabel>
                      <FormControl>
                        <Input type="datetime-local" {...field} />
                      </FormControl>
                      <FormDescription>
                        时间段内该码可被多人使用，例如设置为整个招新周
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <DialogFooter>
                  <Button type="submit" disabled={saving}>
                    {saving ? "生成中…" : "生成"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
