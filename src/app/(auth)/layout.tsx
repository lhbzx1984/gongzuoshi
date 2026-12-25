import Link from "next/link";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-1">
      {/* 左侧品牌面板（桌面端） */}
      <div className="hidden w-[44%] flex-col border-r bg-white lg:flex">
        <Link href="/" className="flex items-center gap-2.5 p-8">
          <span className="flex h-9 shrink-0 items-center justify-center rounded-lg bg-primary px-2.5 text-xs font-bold tracking-tight text-primary-foreground">
            Weave Lab
          </span>
          <span className="text-lg font-semibold tracking-tight">
            Weave Lab智能服务实验室管理系统
          </span>
        </Link>
        <div className="px-8">
          <h2 className="max-w-sm text-2xl font-semibold leading-snug tracking-tight">
            管理实验室的每个人、每个项目、每份成果
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            成员信息 · 学期管理 · 活动相册 · 获奖荣誉 · 邀请码注册
          </p>
        </div>
        <div className="relative mt-auto flex-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/illustrations/auth-welcome.png"
            alt="实验室协作插画"
            className="absolute inset-0 h-full w-full object-contain object-bottom"
          />
        </div>
      </div>

      {/* 右侧表单区 */}
      <div className="flex min-h-screen flex-1 flex-col items-center justify-center bg-muted/40 p-6">
        <Link href="/" className="mb-8 flex items-center gap-2.5 lg:hidden">
          <span className="flex h-9 shrink-0 items-center justify-center rounded-lg bg-primary px-2.5 text-xs font-bold tracking-tight text-primary-foreground">
            Weave Lab
          </span>
          <span className="text-base font-semibold tracking-tight">
            Weave Lab智能服务实验室管理系统
          </span>
        </Link>
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}
