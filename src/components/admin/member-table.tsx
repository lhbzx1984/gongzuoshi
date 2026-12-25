"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowUpDown, Pencil, ShieldCheck, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function MemberTable({
  members,
  currentUserId,
}: {
  members: Profile[];
  currentUserId: string;
}) {
  const router = useRouter();
  const [ascending, setAscending] = useState(true);
  const [keyword, setKeyword] = useState("");

  const sorted = [...members]
    .sort((a, b) => {
      const an = a.name ?? "";
      const bn = b.name ?? "";
      return ascending ? an.localeCompare(bn) : bn.localeCompare(an);
    })
    .filter((m) => {
      const k = keyword.trim().toLowerCase();
      if (!k) return true;
      return [m.name, m.student_no, m.major, m.grade, m.class]
        .filter(Boolean)
        .some((v) => (v as string).toLowerCase().includes(k));
    });

  async function toggleRole(member: Profile) {
    const target = member.role === "admin" ? "member" : "admin";
    if (!confirm(`确定将「${member.name ?? member.id}」${target === "admin" ? "设为管理员" : "取消管理员"}吗？`)) {
      return;
    }
    const supabase = createClient();
    const { error } = await supabase
      .from("profiles")
      .update({ role: target })
      .eq("id", member.id);
    if (error) {
      toast.error("操作失败：" + error.message);
      return;
    }
    toast.success(target === "admin" ? "已设为管理员" : "已取消管理员");
    router.refresh();
  }

  async function removeMember(member: Profile) {
    if (
      !confirm(
        `确定删除「${member.name ?? member.id}」的档案吗？\n注意：仅删除档案记录，账号需在 Supabase Dashboard → Authentication 中手动删除。`,
      )
    ) {
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.from("profiles").delete().eq("id", member.id);
    if (error) {
      toast.error("删除失败：" + error.message);
      return;
    }
    toast.success("档案已删除");
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <input
          className="h-9 w-full max-w-xs rounded-md border border-input bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground"
          placeholder="搜索姓名 / 学号 / 专业 / 班级"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
        <Button
          variant="outline"
          size="sm"
          onClick={() => setAscending((v) => !v)}
        >
          <ArrowUpDown className="h-4 w-4" />
          {ascending ? "姓名升序" : "姓名降序"}
        </Button>
        <span className="text-sm text-muted-foreground">共 {sorted.length} 名成员</span>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>成员</TableHead>
              <TableHead>学号</TableHead>
              <TableHead>专业</TableHead>
              <TableHead>年级/班级</TableHead>
              <TableHead>学籍</TableHead>
              <TableHead>角色</TableHead>
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                  没有匹配的成员
                </TableCell>
              </TableRow>
            ) : (
              sorted.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>
                    <Link
                      href="/profile"
                      className="flex items-center gap-2 hover:underline"
                      title="成员自行在“我的资料”维护"
                    >
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={m.avatar_url ?? undefined} alt={m.name ?? ""} />
                        <AvatarFallback className="text-xs">
                          {m.name?.slice(0, 1) ?? "?"}
                        </AvatarFallback>
                      </Avatar>
                      <span className="font-medium">{m.name ?? "未设置"}</span>
                      {m.id === currentUserId && (
                        <span className="text-xs text-muted-foreground">(我)</span>
                      )}
                    </Link>
                  </TableCell>
                  <TableCell>{m.student_no ?? "—"}</TableCell>
                  <TableCell className="max-w-40 truncate">{m.major ?? "—"}</TableCell>
                  <TableCell>
                    {[m.grade, m.class].filter(Boolean).join(" / ") || "—"}
                  </TableCell>
                  <TableCell>{m.enrollment_status}</TableCell>
                  <TableCell>
                    {m.role === "admin" ? (
                      <Badge variant="secondary">管理员</Badge>
                    ) : (
                      <Badge variant="outline">成员</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={m.role === "admin" ? "取消管理员" : "设为管理员"}
                        onClick={() => void toggleRole(m)}
                        disabled={m.id === currentUserId}
                      >
                        <ShieldCheck className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="删除档案"
                        onClick={() => void removeMember(m)}
                        disabled={m.id === currentUserId}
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
      <p className="text-xs text-muted-foreground">
        <Pencil className="mr-1 inline h-3 w-3" />
        成员的详细资料由本人在“我的资料”页维护；此处可调整角色与删除档案。
      </p>
    </div>
  );
}
