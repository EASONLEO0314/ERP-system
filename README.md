# 企业日报 / 项目管理系统

> **AI 与开发请先阅读本文档**，了解数据模型、导入流程与权限约定。

基于 Next.js 14 的内部日报与项目管理平台，用于**替代飞书多维表格**的企业日报流程。人员、项目、上下级关系及历史日报均来自 Excel `prisma/data/项目人员表.xlsx`，通过增量导入写入数据库。

## 技术栈

- Next.js 14（App Router）+ TypeScript
- Tailwind CSS + shadcn/ui
- Prisma + SQLite（开发）/ PostgreSQL（生产）
- Auth.js v5（Credentials + JWT）
- zod + Server Actions
- recharts + xlsx

## 目录结构

```
app/                      # 页面与 API 路由
  (auth)/login            # 登录
  (dashboard)/            # 主应用（需登录）
    analytics             # 汇总看板
    team                  # 团队管理
    reports/new           # 填写日报
    reports/mine          # 我的日报
    projects              # 项目管理
    users                 # 用户管理（超管）
    settings              # 个人设置
  api/export/reports      # Excel 导出
components/               # UI 组件
lib/
  auth.ts                 # Auth.js 配置
  permissions.ts          # 权限断言
  config.ts               # 日报字段枚举、工时规则
  report-fields.ts        # 状态→类型推导、DB→表单映射
  report-validation.ts    # 日报校验
  actions/                # Server Actions
  reports-aggregation.ts  # 汇总与筛选
  ai/                     # DeepSeek 客户端、Prompt、上下文
prisma/
  schema.prisma           # 数据模型
  data/项目人员表.xlsx    # 人员/项目/日报源数据
  import-from-xlsx.ts     # Excel 增量导入脚本
  seed.ts                 # 演示数据（默认不执行）
```

## 环境变量

复制 `.env.example` 为 `.env`：

```bash
cp .env.example .env
```

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `DATABASE_URL` | `file:./dev.db` | 数据库连接 |
| `AUTH_SECRET` | — | Auth.js 密钥（生产必换） |
| `AUTH_URL` | `http://localhost:3000` | 应用 URL |
| `IMPORT_DEFAULT_PASSWORD` | `ChangeMe123!` | Excel 导入新用户的初始密码 |
| `MAX_DAILY_HOURS` | `16` | 单份日报合计工时上限 |
| `REPORT_BACKFILL_DAYS` | `1` | 允许往前补填天数（`0` = 仅今天） |
| `DEEPSEEK_API_KEY` | — | DeepSeek API Key（勿提交 Git） |
| `DEEPSEEK_MODEL` | `deepseek-chat` | 模型名称 |
| `AI_DAILY_LIMIT_PER_USER` | `10` | 每用户每日 AI 调用上限 |

生成 `AUTH_SECRET`：

```bash
openssl rand -base64 32
```

## 数据库操作

### 生产 / 已导入库（推荐）

**切勿**对已有数据执行 `prisma migrate reset` 或 `SEED_DEMO=1 npm run db:seed`，否则会清空或覆盖已导入的真实数据。

```bash
npm install
npm run db:migrate:deploy    # 仅应用追加迁移
npm run db:import            # 从 Excel 增量导入人员/项目
npm run db:import -- --reports   # 同时导入「日报统计RAW」
npm run db:import -- --dry-run   # 仅解析，不写库
```

### 本地演示数据（空库开发）

仅在**全新空库**且需要演示账号时使用：

```bash
npm run db:migrate
SEED_DEMO=1 npm run db:seed
```

演示账号见下方「默认测试账号」。

### 启动

```bash
npm run dev
```

访问 [http://localhost:3000](http://localhost:3000)

## 角色与权限

| 角色 | 说明 |
|------|------|
| `SUPER_ADMIN` | 超管：用户 CRUD、删除用户/日报、全局汇总、团队管理 |
| `LEADER` | 项目负责人：管理所属项目成员、查看项目日报 |
| `MEMBER` | 执行人：填写本人日报、查看个人分析 |

权限逻辑集中在 `lib/permissions.ts`：

- 填报：仅能选择已分配且活跃的项目
- 汇总：按可访问项目/下属范围过滤
- 团队管理：负责人可管理直属下属的上级关系
- 管理员删除：`adminDeleteReport` / `adminDeleteReportItem` / `deleteUser`

## 日报字段规范

与 Excel 工作表 **「日报统计RAW」** 九列对齐；另保留 **工作内容**（`content`）为必填补充说明。

| Excel 列 | 系统字段 | 填写页 | 说明 |
|----------|----------|--------|------|
| 人员 | `DailyReport.user` | 只读 | 当前登录用户姓名 |
| 分类 | `DailyReportItem.category` | 下拉 | 业务/管理/研发/销售/宣传 |
| 日期 | `DailyReport.date` | 日期选择 | 每人每天一份日报 |
| 状态 | `DailyReportItem.workStatus` | 下拉 | 坐班/居家办公/出差/驻场/实验室坐班/请假 |
| 项目名称 | `projectId` → `Project` | 下拉 | 仅显示可填报的活跃项目 |
| 项目负责人 | `Project.leader` | 只读 | 选项目后自动带出 |
| 工时 | `DailyReportItem.hours` | 数字 | 0.5 的倍数；请假/休息可为 0 |
| 项目阶段 | `DailyReportItem.itemPhase` | 下拉 | 行级阶段，与项目级 `Project.phase` 独立 |
| 直属上级 | `User.manager` | 只读 | 来自组织关系，导入或团队管理维护 |
| （补充）工作内容 | `DailyReportItem.content` | 文本域 | **必填** |

**自动推导**：`workStatus` 在保存时通过 `deriveReportType()` 设置 `type`（`WORK` / `LEAVE` / `REST`），用于工时汇总统计。

枚举定义见 `lib/config.ts`：`REPORT_CATEGORY_OPTIONS`、`REPORT_WORK_STATUS_OPTIONS`、`REPORT_ITEM_PHASE_OPTIONS`。

## Excel 导入说明

源文件：`prisma/data/项目人员表.xlsx`

| 工作表 | 导入内容 |
|--------|----------|
| `项目人员表` | 项目编号、负责人、分类、阶段、成员 → `Project` + `ProjectMember` |
| `日报统计RAW` | 九列日报字段 + 工作内容 → `DailyReport` / `DailyReportItem`（需 `--reports`） |

导入特点：

- **Upsert 增量**，不清空现有数据
- 根据「直属上级」列更新 `User.managerId`
- 根据「项目负责人」列校验/更新 `Project.leaderId`
- 新用户默认密码由 `IMPORT_DEFAULT_PASSWORD` 控制

```bash
npm run db:import -- --file prisma/data/项目人员表.xlsx --reports
```

## 功能模块索引

| 路由 | 功能 |
|------|------|
| `/` | 工作台首页 |
| `/reports/new` | 填写日报（九字段 + 工作内容） |
| `/reports/mine` | 我的日报（展开明细、编辑、删除） |
| `/analytics` | 汇总看板：图表、筛选、明细 Tab、Excel 导出、团队负荷、AI 摘要 |
| `/team` | 团队管理（上下级、负荷） |
| `/projects` | 项目列表与创建 |
| `/projects/[id]` | 项目详情、成员、洞察、里程碑 |
| `/users` | 用户管理（超管）：上下级、项目分配、删除用户 |
| `/settings` | 个人设置 |
| `/api/export/reports` | 导出 Excel（列名与「日报统计RAW」一致 + 工作内容） |

### AI 功能

- 填写页：AI 生成草稿、单条内容润色（不自动提交）
- 汇总看板 / 项目洞察：管理摘要、项目简报
- 全局 AI 助手：基于团队上下文问答（`lib/ai/context/global-team.ts`）

部署：在 `.env` 配置 `DEEPSEEK_API_KEY` 后重启应用。未配置时图表与表格仍可用。

## 常用命令

| 命令 | 说明 |
|------|------|
| `npm run dev` | 启动开发服务器 |
| `npm run build` | 生产构建 |
| `npm run db:migrate` | 开发环境迁移（交互式） |
| `npm run db:migrate:deploy` | 生产/已导入库追加迁移 |
| `npm run db:import` | Excel 增量导入 |
| `npm run db:seed` | 演示数据（需 `SEED_DEMO=1`） |
| `npm run db:studio` | Prisma Studio |

## 默认测试账号

仅在使用 `SEED_DEMO=1 npm run db:seed` 时有效：

| 账号 | 角色 | 密码 |
|------|------|------|
| admin | 超级管理员 | Admin123! |
| leader1 / leader2 | 项目负责人 | Leader123! |
| member1 ~ member3 | 执行人 | Member123! |

Excel 导入用户的初始密码为 `IMPORT_DEFAULT_PASSWORD`（默认 `ChangeMe123!`）。

## 切换到 PostgreSQL

1. 修改 `prisma/schema.prisma` 中 `datasource db` 的 `provider` 为 `postgresql`
2. 更新 `.env` 中的 `DATABASE_URL`
3. 运行 `npm run db:migrate:deploy`

## 开发扩展点

- **聚合与报表**：`lib/reports-aggregation.ts`（周报/月报、审批流可在此扩展）
- **字段枚举**：`lib/config.ts` 与 Excel 保持同步
- **导入映射**：`prisma/import-from-xlsx.ts`
- **权限**：`lib/permissions.ts`

## 说明

- 首次登录强制改密：预留二期
- 旧日报数据若缺少 `category` / `workStatus` / `itemPhase`，编辑时会用默认值补齐；重新 `db:import --reports` 可从 Excel 回填
