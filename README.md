# Weave Lab 智能服务实验室管理系统

基于 **Next.js 16 + Supabase + shadcn/ui** 的实验室管理平台：成员信息采集、学期管理、活动与获奖记录、积分激励、作品墙、简历生成与 AI 润色、校招岗位匹配、邀请码注册、管理员后台。

## 功能一览

| 分组 | 模块 | 说明 | 主要入口 |
| --- | --- | --- | --- |
| 身份与档案 | 邀请码注册 | 新成员凭管理员发放的邀请码注册，自动绑定角色；首位引导码注册者自动成为管理员 | `/register` |
| 身份与档案 | 成员登录 | 邮箱 + 密码，会话由 `proxy.ts` 自动刷新并按角色分流（学员→工作台，管理员→管理控制台） | `/login` |
| 身份与档案 | 我的资料 | 姓名、学号、出生年月、专业、年级、班级、学籍状态、技术特长（标签）、头像上传、选择当前学期 | `/profile` |
| 身份与档案 | 工作台 | 个人信息卡 + 当前学期 + 成员/活动/获奖/积分统计 + 最近活动 + 我的获奖 | `/dashboard` |
| 实验室运营 | 工作室活动 | 管理员发布活动（含封面，区分「活动 / 竞赛」），成员浏览详情、在线报名/取消并上传活动照片 | `/activities`、`/activities/[id]` |
| 实验室运营 | 获奖荣誉 | 荣誉墙展示全员获奖（级别徽标 + 证书照片），成员自助增删改自己的获奖 | `/awards` |
| 实验室运营 | 作品墙 | 成员发布项目/作品（标题、描述、配图、外链、所属学期），管理员可维护 | `/works` |
| 成长激励 | 积分体系 | 数据库触发器按 `point_rules` 自动发分：参加活动 +2、参加竞赛 +5、获校/市/省/国家级奖 +2/+4/+6/+10；取消报名或删除获奖自动撤回积分；规则分值由管理员在后台调整，学员端可查看积分流水 | `/admin/points`、`/dashboard` |
| 求职辅助 | 简历生成器 | 自动带入个人资料、活动经历、作品与获奖；支持内置模板、管理员上传自定义 HTML 模板（占位符替换）、AI 润色个人总结、打印预览与 SMTP 邮件发送 | `/resume`、`/api/resume/*` |
| 求职辅助 | 校招岗位匹配 | 实时拉取 offer先生校招开放平台数据，结合关键词/城市/学历筛选并由 LLM 打分给出推荐理由；岗位不落库，投递跳转平台原始链接 | `/jobs`、`/api/jobs/match` |
| 系统管理 | 管理后台 | 成员管理（搜索/角色/删除）、学期管理、活动管理、邀请码生成、积分规则设置、全员贡献与积分统计 | `/admin/*` |
| 系统管理 | 个人设置 | 每人独立配置 LLM（Base URL / Model ID / API Key）与 SMTP（服务器/端口/账号/授权码/发件人） | `/settings` |

## 快速开始

### 1. 创建 Supabase 项目

1. 访问 [supabase.com](https://supabase.com) 注册并 **New project**（区域建议选 Singapore）
2. 记下 **Project URL** 和 **anon public key**（Project Settings → API）

### 2. 初始化数据库

在 Supabase Dashboard → **SQL Editor** 中**按顺序**执行：

1. `supabase/schema.sql` — 建表、RLS 策略、触发器、邀请码 RPC、积分触发器与存量回填、基础存储桶
   - 已整合：`schema-1-tables.sql` ~ `schema-4-storage.sql`、`migration-invite-window.sql`、`migration-participation-works.sql`、`migration-points.sql`、`fix-role-guard.sql`
2. `supabase/seed.sql` — 初始学期 + 引导管理员邀请码
3. `supabase/migration-user-settings.sql` — `user_settings` 表（LLM / SMTP 个人配置），未合入 `schema.sql`
4. `supabase/migration-resume-templates.sql` — `resume-templates` 存储桶及管理员读写策略，未合入 `schema.sql`

> 若是老库增量升级，则按需单独执行对应的 `migration-*.sql` 与 `fix-role-guard.sql`。

> ⚠️ 请修改 seed.sql 中的引导邀请码 `ADMIN-BOOTSTRAP-2026` 为你自己的私有码。第一位注册者使用它注册后自动成为管理员。

### 3. 关闭邮箱验证

Project Settings → **Authentication → Sign In / Providers**，关闭 **Confirm email**。
（若保持开启，注册后需到邮箱点击验证链接，邀请码会在首次登录时自动补绑。）

### 4. 配置本地环境变量

```bash
cp .env.local.example .env.local
# 编辑 .env.local 填入 URL 和 anon key
```

| 变量 | 必需 | 用途 |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | 是 | Supabase 项目地址 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 是 | Supabase anon public key |
| `OFFER_CAMPUS_API_KEY` | 否 | offer先生校招开放平台接口密钥；不配置时 `/jobs` 无法拉取岗位 |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` | 否 | 简历邮件发送的全局兜底配置；优先取「设置」页中每位用户自己的 SMTP 配置 |

> LLM 能力按 BYOK（自带密钥）设计：Base URL / Model ID / API Key 由每位用户在「设置」页填写并存入 `user_settings`，兼容 OpenAI `/chat/completions` 接口，系统不托管模型密钥。AI 润色与岗位智能打分都依赖此配置。

### 5. 启动

```bash
npm install
npm run dev
```

`npm run dev` 通过 `scripts/dev-with-proxy.mjs` 启动：自动探测 `127.0.0.1:7897` 本地代理，存活则作为代理访问 Supabase，否则直连。

打开 <http://localhost:3000>，用引导邀请码注册第一位管理员，即可进入后台为其他成员生成邀请码。

## 项目结构

```
├── supabase/
│   ├── schema.sql                        # 全量建表/RLS/触发器/RPC/存储桶（含积分与作品墙）
│   ├── seed.sql                          # 初始学期 + 引导邀请码
│   ├── schema-1-tables.sql ~ schema-4-storage.sql  # 基础 schema 拆分版
│   ├── migration-invite-window.sql       # 邀请码生效窗口与每人使用次数限制
│   ├── migration-participation-works.sql # 活动报名表、作品表与 works 存储桶
│   ├── migration-points.sql              # 积分规则/流水表、发分与撤回触发器、存量回填
│   ├── migration-user-settings.sql       # 用户 LLM/SMTP 配置表（需单独执行）
│   ├── migration-resume-templates.sql    # 简历模板存储桶与策略（需单独执行）
│   └── fix-role-guard.sql                # 角色防提权守卫修复
├── src/
│   ├── proxy.ts                          # 会话刷新 + 路由门禁（Next 16 proxy，原 middleware）
│   ├── app/
│   │   ├── (auth)/                       # 登录 / 邀请码注册
│   │   ├── (app)/                        # 工作台 / 资料 / 活动 / 获奖 / 作品 / 简历 / 岗位匹配 / 设置
│   │   ├── (admin)/admin/                # 成员 / 学期 / 活动 / 邀请码 / 积分 / 作品 / 统计
│   │   ├── api/                          # resume/ai-polish、resume/email、jobs/match
│   │   └── auth/callback/                # 邮箱验证回调
│   ├── components/                       # 业务组件 + ui/（shadcn）
│   └── lib/
│       ├── supabase/                     # browser/server 客户端封装
│       ├── resume-templates.ts           # 内置简历模板与占位符渲染
│       └── types.ts                      # 数据库类型与积分规则标签
└── .env.local.example                    # 环境变量模板
```

## 数据权限（RLS）要点

- 所有业务表启用行级安全：登录用户可读成员、活动、作品、获奖与积分规则；本人仅可编辑自己的档案、获奖、作品与 `user_settings`
- `point_records` 由 `SECURITY DEFINER` 触发器自动写入，学员只读；`point_rules` 仅管理员可修改
- `invites` 仅管理员可直接操作，注册流程通过 `SECURITY DEFINER` RPC 校验/消费邀请码
- Storage：`avatars` / `activity-photos` / `award-photos` / `works` / `resume-templates` 公开可读；用户仅可写自己 `userId/` 目录，`resume-templates` 仅管理员可增删改
- 数据库触发器 `protect_profile_role` 阻止普通成员自行提升为管理员

## 常见操作

- **删除成员账号**：后台删除的是档案记录；要彻底删除登录账号，请到 Supabase Dashboard → Authentication → Users 手动删除
- **学期更替**：后台 → 学期管理 → 新增学期并「设为当前」，成员可在资料页切换
- **管理员交接**：后台生成一个 admin 角色的邀请码交给继任者注册，或直接在成员管理中调整角色
- **调整积分规则**：后台 → 积分设置 → 修改各项分值；分值为 0 表示该项不发分；修改只影响此后新增的流水，已有流水保留
- **启用 AI 与邮件发送**：成员到「设置」页填写 LLM 三要素与 SMTP 参数；未配置时相应功能返回明确提示
- **启用校招岗位匹配**：在服务端 `.env.local` 配置 `OFFER_CAMPUS_API_KEY`，并在「设置」页配置 LLM 以启用智能打分（未配置 LLM 时仍可浏览岗位列表）
