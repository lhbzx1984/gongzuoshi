# Weave Lab 智能服务实验室管理系统

基于 **Next.js 16 + Supabase + shadcn/ui** 的实验室管理平台：成员信息采集、学期管理、实验室活动与获奖记录、邀请码注册、管理员后台。

## 功能一览

| 模块 | 说明 |
| --- | --- |
| 邀请码注册 | 新成员凭管理员发放的邀请码注册，自动绑定角色 |
| 成员登录 | 邮箱 + 密码，会话由 proxy 自动刷新 |
| 我的资料 | 姓名、学号、出生年月、专业、年级、班级、学籍状态、技术特长（标签）、头像上传、选择当前学期 |
| 工作台 | 个人信息卡 + 当前学期 + 成员/活动/获奖统计 + 最近活动 + 我的获奖 |
| 工作室活动 | 管理员发布活动（含封面），成员浏览详情并上传活动照片 |
| 获奖荣誉 | 荣誉墙展示全员获奖（级别徽标 + 证书照片），成员自助增删改自己的获奖 |
| 管理后台 | 成员管理（搜索/角色/删除）、学期管理、活动管理、邀请码生成 |

## 快速开始

### 1. 创建 Supabase 项目

1. 访问 [supabase.com](https://supabase.com) 注册并 **New project**（区域建议选 Singapore）
2. 记下 **Project URL** 和 **anon public key**（Project Settings → API）

### 2. 初始化数据库

在 Supabase Dashboard → **SQL Editor** 中依次执行：

1. `supabase/schema.sql` — 建表、RLS 策略、触发器、邀请码 RPC、存储桶
2. `supabase/seed.sql` — 初始学期 + 引导管理员邀请码

> ⚠️ 请修改 seed.sql 中的引导邀请码 `ADMIN-BOOTSTRAP-2026` 为你自己的私有码。第一位注册者使用它注册后自动成为管理员。

### 3. 关闭邮箱验证

Project Settings → **Authentication → Sign In / Providers**，关闭 **Confirm email**。
（若保持开启，注册后需到邮箱点击验证链接，邀请码会在首次登录时自动补绑。）

### 4. 配置本地环境变量

```bash
cp .env.local.example .env.local
# 编辑 .env.local 填入 URL 和 anon key
```

### 5. 启动

```bash
npm install
npm run dev
```

打开 <http://localhost:3000>，用引导邀请码注册第一位管理员，即可进入后台为其他成员生成邀请码。

## 项目结构

```
├── supabase/
│   ├── schema.sql          # 数据库初始化脚本（表/RLS/触发器/RPC/存储桶）
│   └── seed.sql            # 初始学期 + 引导邀请码
├── src/
│   ├── proxy.ts            # 会话刷新 + 路由门禁（Next 16 proxy，原 middleware）
│   ├── app/
│   │   ├── (auth)/         # 登录 / 邀请码注册
│   │   ├── (app)/          # 工作台 / 我的资料 / 活动 / 获奖 / 管理后台
│   │   └── auth/callback/  # 邮箱验证回调
│   ├── components/         # 业务组件 + ui/（shadcn）
│   └── lib/
│       ├── supabase/       # browser/server 客户端封装
│       └── types.ts        # 数据库类型
└── .env.local.example      # 环境变量模板
```

## 数据权限（RLS）要点

- 所有业务表启用行级安全：登录用户可读成员与活动；本人仅可编辑自己的档案与获奖
- `invites` 仅管理员可直接操作，注册流程通过 `SECURITY DEFINER` RPC 校验/消费邀请码
- Storage：`avatars` / `activity-photos` / `award-photos` 公开可读，用户仅可写自己 `userId/` 目录
- 数据库触发器阻止普通成员自行提升为管理员

## 常见操作

- **删除成员账号**：后台删除的是档案记录；要彻底删除登录账号，请到 Supabase Dashboard → Authentication → Users 手动删除
- **学期更替**：后台 → 学期管理 → 新增学期并「设为当前」，成员可在资料页切换
- **管理员交接**：后台生成一个 admin 角色的邀请码交给继任者注册，或直接在成员管理中调整角色
