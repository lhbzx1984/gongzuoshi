"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Briefcase,
  CalendarDays,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Shapes,
  Trophy,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

export interface CurrentUser {
  email: string;
  name: string;
  avatarUrl: string | null;
  role: "member" | "admin";
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "工作台", icon: LayoutDashboard },
  { href: "/profile", label: "我的资料", icon: UserRound },
  { href: "/activities", label: "工作室活动", icon: CalendarDays },
  { href: "/works", label: "作品展示", icon: Shapes },
  { href: "/awards", label: "获奖荣誉", icon: Trophy },
  { href: "/resume", label: "简历生成", icon: FileText },
  { href: "/jobs", label: "岗位匹配", icon: Briefcase },
  { href: "/settings", label: "设置", icon: Settings },
];

// 管理员不进学员端：只保留个人资料、设置与管理控制台
const ADMIN_NAV_ITEMS = [
  { href: "/profile", label: "我的资料", icon: UserRound },
  { href: "/settings", label: "设置", icon: Settings },
];

const ADMIN_ENTRY = { href: "/admin", label: "管理控制台", icon: ShieldCheck };

function NavLinks({ role, onNavigate }: { role: string; onNavigate?: () => void }) {
  const pathname = usePathname();

  function isActive(href: string) {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const items = role === "admin" ? ADMIN_NAV_ITEMS : NAV_ITEMS;

  return (
    <nav className="flex flex-col gap-1">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          onClick={onNavigate}
          className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            isActive(item.href)
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <item.icon className="h-4 w-4" />
          {item.label}
        </Link>
      ))}
      {role === "admin" && (
        <>
          <Separator className="my-2" />
          <Link
            href={ADMIN_ENTRY.href}
            onClick={onNavigate}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              isActive(ADMIN_ENTRY.href)
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <ADMIN_ENTRY.icon className="h-4 w-4" />
            {ADMIN_ENTRY.label}
          </Link>
        </>
      )}
    </nav>
  );
}

function UserBlock({ user }: { user: CurrentUser }) {
  const router = useRouter();

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    toast.success("已退出登录");
    router.push("/login");
    router.refresh();
  }

  const initials = user.name?.slice(0, 1) ?? "?";

  return (
    <div className="mt-auto space-y-3">
      <Separator />
      <div className="flex items-center gap-3 px-1">
        <Avatar className="h-9 w-9">
          <AvatarImage
            src={user.avatarUrl ?? "/illustrations/default-avatar.png"}
            alt={user.name}
          />
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
        {user.role === "admin" && <Badge variant="secondary">管理员</Badge>}
      </div>
      <Button variant="outline" size="sm" className="w-full" onClick={handleLogout}>
        <LogOut className="h-4 w-4" />
        退出登录
      </Button>
    </div>
  );
}

function SidebarInner({ user }: { user: CurrentUser }) {
  const homeHref = user.role === "admin" ? "/admin" : "/dashboard";
  return (
    <div className="flex h-full flex-col gap-6 p-4">
      <Link href={homeHref} className="flex items-center gap-2 px-1">
        <span className="flex h-8 shrink-0 items-center justify-center rounded-lg bg-primary px-2 text-[11px] font-bold tracking-tight text-primary-foreground">
          Weave Lab
        </span>
        <span className="text-sm font-semibold tracking-tight">智能服务实验室</span>
      </Link>
      <NavLinks role={user.role} />
      <UserBlock user={user} />
    </div>
  );
}

export default function AppShell({
  user,
  children,
}: {
  user: CurrentUser;
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-1">
      {/* 桌面端侧边栏 */}
      <aside className="hidden w-64 shrink-0 border-r bg-muted/30 md:block">
        <SidebarInner user={user} />
      </aside>

      {/* 移动端顶栏 + 抽屉 */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-3 border-b bg-background px-4 md:hidden">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="打开菜单">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 p-0">
              <SheetTitle className="sr-only">导航菜单</SheetTitle>
              <SidebarInner user={user} />
            </SheetContent>
          </Sheet>
          <span className="font-semibold">Weave Lab · 智能服务实验室</span>
        </header>
        <main className="flex-1 p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
