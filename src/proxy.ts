import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = ["/dashboard", "/profile", "/activities", "/awards", "/works", "/resume", "/jobs", "/settings", "/admin"];
const AUTH_PAGES = ["/login", "/register"];
// 仅学员可访问的页面（管理员被弹回管理控制台）
const MEMBER_ONLY_PAGES = ["/dashboard"];

// Next.js 16 路由代理（原 middleware）：刷新会话 + 路由门禁
export default async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  const { data } = await supabase.auth.getUser();
  const user = data.user;
  const path = request.nextUrl.pathname;

  const isProtected = PROTECTED_PREFIXES.some(
    (p) => path === p || path.startsWith(`${p}/`),
  );

  if (!user && isProtected) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("next", path);
    return NextResponse.redirect(redirectUrl);
  }

  if (user && AUTH_PAGES.includes(path)) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.search = "";
    redirectUrl.pathname = profile?.role === "admin" ? "/admin" : "/dashboard";
    return NextResponse.redirect(redirectUrl);
  }

  // 需要按角色分流的路径：根路径、学员工作台、管理后台
  const needsRole =
    user &&
    (path === "/" ||
      MEMBER_ONLY_PAGES.some((p) => path === p || path.startsWith(`${p}/`)) ||
      path === "/admin" ||
      path.startsWith("/admin/"));

  if (user && needsRole) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    const isAdmin = profile?.role === "admin";
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.search = "";

    // 管理员不进学员工作台
    if (isAdmin && (path === "/" || MEMBER_ONLY_PAGES.some((p) => path === p || path.startsWith(`${p}/`)))) {
      redirectUrl.pathname = "/admin";
      return NextResponse.redirect(redirectUrl);
    }

    // 学员不进管理后台
    if (!isAdmin && (path === "/admin" || path.startsWith("/admin/"))) {
      redirectUrl.pathname = "/dashboard";
      return NextResponse.redirect(redirectUrl);
    }
  }

  return response;
}

export const config = {
  matcher: [
    // 排除静态资源
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
