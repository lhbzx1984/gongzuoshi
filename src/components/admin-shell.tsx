"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  CalendarPlus,
  Coins,
  Images,
  KeyRound,
  LogOut,
  Menu,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

export interface AdminUser {
  email: string;
  name: string;
  avatarUrl: string | null;
}

const ADMIN_NAV = [
  { href: "/admin/stats", label: "数据统计", icon: BarChart3, exact: false },
  { href: "/admin", label: "学员管理", icon: UserRound, exact: true },
  { href: "/admin/semesters", label: "学期管理", icon: CalendarDays, exact: false },
  { href: "/admin/activities", label: "活动/竞赛管理", icon: CalendarPlus, exact: false },
  { href: "/admin/works", label: "作品管理", icon: Images, exact: false },
  { href: "/admin/invites", label: "邀请码", icon: KeyRound, exact: false },
  { href: "/admin/points", label: "积分设置", icon: Coins, exact: false },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  function isActive(item: (typeof ADMIN_NAV)[number]) {
    return item.exact ? pathname === item.href : pathname.startsWith(item.href);
  }

  return (
    <nav className="flex flex-col gap-1">
      {ADMIN_NAV.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          onClick={onNavigate}
          className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            isActive(item)
              ? "bg-indigo-500 text-white"
              : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          }`}
        >
          <item.icon className="h-4 w-4" />
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

function UserBlock({ user }: { user: AdminUser }) {
  const router = useRouter();

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    toast.success("已退出登录");
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="mt-auto space-y-3">
      <Separator className="bg-zinc-800" />
      <div className="flex items-center gap-3 px-1">
        <Avatar className="h-9 w-9">
          <AvatarImage
            src={user.avatarUrl ?? "/illustrations/default-avatar.png"}
            alt={user.name}
          />
          <AvatarFallback>{user.name?.slice(0, 1) ?? "?"}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-zinc-100">{user.name}</p>
          <p className="truncate text-xs text-zinc-500">{user.email}</p>
        </div>
        <Badge className="border-0 bg-indigo-500/20 text-indigo-300">管理员</Badge>
      </div>
      <Button
        variant="outline"
        size="sm"
        className="w-full border-zinc-700 bg-transparent text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100"
        onClick={handleLogout}
      >
        <LogOut className="h-4 w-4" />
        退出登录
      </Button>
    </div>
  );
}

function SidebarInner({ user }: { user: AdminUser }) {
  return (
    <div className="flex h-full flex-col gap-6 bg-zinc-900 p-4">
      <div className="flex items-center gap-2 px-1">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500 text-sm font-bold text-white">
          <ShieldCheck className="h-4 w-4" />
        </span>
        <div>
          <p className="text-sm font-semibold tracking-tight text-zinc-100">管理控制台</p>
          <p className="text-[11px] text-zinc-500">Weave Lab 智能服务实验室</p>
        </div>
      </div>
      <NavLinks />
      <UserBlock user={user} />
    </div>
  );
}

export default function AdminShell({
  user,
  children,
}: {
  user: AdminUser;
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-1 bg-zinc-50">
      {/* 桌面端独立侧边栏 */}
      <aside className="hidden w-64 shrink-0 md:block">
        <SidebarInner user={user} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* 移动端顶栏 */}
        <header className="flex h-14 items-center gap-3 border-b bg-zinc-900 px-4 md:hidden">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label="打开菜单"
                className="text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 border-0 bg-zinc-900 p-0">
              <SheetTitle className="sr-only">管理控制台导航</SheetTitle>
              <SidebarInner user={user} />
            </SheetContent>
          </Sheet>
          <span className="font-semibold text-zinc-100">管理控制台</span>
        </header>
        <main className="flex-1 p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
