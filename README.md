# ERP 2.0 - 企业日报与项目管理系统

> **AI 与开发请先阅读本文档**，了解系统架构、功能模块与开发规范。

基于 Next.js 14 的企业级日报与项目管理平台，集成审批中心、客户管理、权限模板等功能。支持从 Excel 增量导入人员、项目和历史日报数据。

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
    approvals             # 审批中心（飞书审批同步）
    customers             # 客户管理
    ledger                # 台账管理
    me                    # 个人中心
    people                # 人员管理
    team                  # 团队管理
      reviews             # 工时确认
    reports/new           # 填写日报
    reports/mine          # 我的日报
    projects              # 项目管理
    users                 # 用户管理（超管）
    settings              # 个人设置
      permissions         # 权限模板
      dictionaries        # 字典管理
      audit-log           # 操作日志
  api/
    approvals             # 审批数据代理（转发到 Python 服务）
    export/reports        # Excel 导出
components/               # UI 组件
  reports/
    weekly-report-calendar.tsx  # 周报日历组件
lib/
  auth.ts                 # Auth.js 配置
  permissions.ts          # 权限断言
  permission-service.ts   # 权限服务（模板化权限系统）
  permission-template-config.ts  # 权限模板配置
  config.ts               # 日报字段枚举、工时规则
  report-fields.ts        # 状态→类型推导、DB→表单映射
  report-validation.ts    # 日报校验
  contextual-nav.ts       # 上下文导航（项目/看板子菜单）
  chart-colors.ts         # 图表配色
  hours-utils.ts          # 工时计算工具
  actions/                # Server Actions
    hours-reviews.ts      # 工时确认
    permission-templates.ts  # 权限模板
    weekly-plans.ts       # 周计划
    todos.ts              # 待办事项
  reports-aggregation.ts  # 汇总与筛选
  ai/                     # DeepSeek 客户端、Prompt、上下文
prisma/
  schema.prisma           # 数据模型
  data/项目人员表.xlsx    # 人员/项目/日报源数据
  import-from-xlsx.ts     # Excel 增量导入脚本
  seed.ts                 # 演示数据（默认不执行）
  migrations/             # 数据库迁移
    20260610084122_weekly_plan_and_hours_review/  # 周计划与工时确认
    20260610143000_permission_templates/          # 权限模板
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
| `APPROVAL_SYNC_URL` | `http://localhost:8001` | 审批同步服务地址 |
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
| `SALES` | 销售：客户管理、销售业务相关 |
| `MEMBER` | 执行人：填写本人日报、查看个人分析 |

### 权限系统

- **基础权限**：`lib/permissions.ts` - 角色断言与基础权限检查
- **模板化权限**：`lib/permission-service.ts` - 基于权限模板的细粒度权限控制
- **权限模板配置**：`lib/permission-template-config.ts` - 定义默认权限模板

权限逻辑：

- 填报：仅能选择已分配且活跃的项目
- 汇总：按可访问项目/下属范围过滤
- 团队管理：负责人可管理直属下属的上级关系
- 管理员删除：`adminDeleteReport` / `adminDeleteReportItem` / `deleteUser`

### 权限模板

系统支持通过权限模板为不同角色配置细粒度权限：

- 超级管理员模板：全部权限
- 项目负责人模板：项目、团队、日报相关权限
- 执行人模板：个人日报、项目查看权限
- 销售模板：客户管理、销售业务权限

管理员可在 `/settings/permissions` 页面管理权限模板和分配模板给用户。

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
| `/reports/mine` | 我的日报（展开明细、编辑、删除、周报日历视图） |
| `/analytics` | 汇总看板：图表、筛选、明细 Tab、Excel 导出、团队负荷、AI 摘要 |
| `/team` | 团队管理（上下级、负荷、查询/分组/排序） |
| `/team/reviews` | 工时确认（周工时确认、月度总结） |
| `/projects` | 项目列表与创建（分页、筛选、马卡龙配色标签） |
| `/projects/[id]` | 项目详情、成员、洞察、里程碑、周计划 |
| `/customers` | 客户管理（客户信息、关联项目） |
| `/approvals` | 审批中心（飞书审批数据同步展示，7 类审批） |
| `/users` | 用户管理（超管）：上下级、项目分配、删除用户、查询/分组/排序 |
| `/settings` | 个人设置（个人信息、修改密码） |
| `/settings/permissions` | 权限模板管理 |
| `/settings/dictionaries` | 字典管理（职级、工作状态、项目角色、项目分类） |
| `/settings/audit-log` | 操作日志（关键操作审计） |
| `/api/approvals` | 审批数据代理（转发到 Python 同步服务） |
| `/api/export/reports` | 导出 Excel（列名与「日报统计RAW」一致 + 工作内容） |

### 审批中心

审批中心集成飞书审批数据，支持 7 类审批类型：

1. 采购申请
2. 居家办公
3. 请假申请
4. 开票申请
5. 费用报销
6. 付款申请
7. 用章用印

数据通过独立的 Python 服务（`purchase-sync`）从飞书 API 同步，每 5 分钟自动更新。

**部署要求**：
- Python 服务运行在 `localhost:8001`
- Next.js 通过 `/api/approvals` 路由代理请求
- 环境变量 `APPROVAL_SYNC_URL` 配置服务地址

### AI 功能

- 填写页：AI 生成草稿、单条内容润色（不自动提交）
- 汇总看板 / 项目洞察：管理摘要、项目简报
- 全局 AI 助手：基于团队上下文问答（`lib/ai/context/global-team.ts`）

部署：在 `.env` 配置 `DEEPSEEK_API_KEY` 后重启应用。未配置时图表与表格仍可用。

### 周报日历组件

`components/reports/weekly-report-calendar.tsx` 提供按周展示项目工时的表格视图：

- 横轴：星期一到星期日（显示日期）
- 纵轴：各项目
- 单元格：该项目的工时数
- 支持年月周切换

用于替代原有的月度填报概览，提供更直观的工时分布视图。

### 项目标签配色

项目标签使用马卡龙配色系统，根据项目名称生成稳定的颜色：

- 12 种低饱和度浅彩色背景
- 深色文字确保可读性
- 同一项目在不同页面显示相同颜色
- 颜色映射函数：`getProjectColorStyle()`

应用于团队管理和用户管理页面的项目标签展示。

### 查询/分组/排序

团队管理和用户管理模块支持：

- **查询**：按姓名、部门、项目等字段搜索
- **分组**：按部门、角色、状态等维度分组显示
- **排序**：按姓名、工时、创建时间等字段排序

项目管理模块支持分页（每页 20 条）和多条件筛选。

## 常用命令

| 命令 | 说明 |
|------|------|
| `npm run dev` | 启动开发服务器 |
| `npm run build` | 生产构建 |
| `npm run start` | 启动生产服务器 |
| `npm run lint` | ESLint 检查 |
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

## 部署指南

### 生产环境部署

1. 构建项目：
   ```bash
   npm run build
   ```

2. 打包部署文件：
   ```bash
   tar -czf erp-2.0-deploy.tar.gz \
     .next app components hooks lib types \
     prisma/schema.prisma prisma/migrations \
     package.json package-lock.json \
     next.config.mjs postcss.config.mjs \
     tailwind.config.ts tsconfig.json middleware.ts
   ```

3. 上传到服务器并解压

4. 安装依赖：
   ```bash
   npm install --production
   ```

5. 配置环境变量（`.env`）

6. 启动服务（推荐使用 PM2）：
   ```bash
   pm2 start npm --name "erp-2.0" -- start
   ```

### 审批服务部署

审批数据同步服务（Python）需要独立部署：

1. 安装依赖：`pip install -r requirements.txt`
2. 配置飞书应用凭证
3. 启动服务：`python app.py`（默认端口 8001）
4. 使用 PM2 管理：`pm2 start app.py --name "purchase-sync" --interpreter python3`

详细部署指南参考 `docs/ECS部署指南.md`。

## 开发扩展点

- **聚合与报表**：`lib/reports-aggregation.ts`（周报/月报、审批流可在此扩展）
- **字段枚举**：`lib/config.ts` 与 Excel 保持同步
- **导入映射**：`prisma/import-from-xlsx.ts`
- **权限**：`lib/permissions.ts`、`lib/permission-service.ts`
- **审批集成**：`app/api/approvals/route.ts`（代理层）
- **图表配色**：`lib/chart-colors.ts`
- **上下文导航**：`lib/contextual-nav.ts`

## 说明

- 首次登录强制改密：预留二期
- 旧日报数据若缺少 `category` / `workStatus` / `itemPhase`，编辑时会用默认值补齐；重新 `db:import --reports` 可从 Excel 回填
- 审批数据每 5 分钟自动同步，无需手动操作
- 项目标签颜色基于名称哈希，保证同一项目颜色一致
- 侧边栏导航使用精确匹配，避免误高亮

## 文档索引

- `docs/需求文档.md` - 系统需求与功能规划
- `docs/工作计划.md` - 开发计划与里程碑
- `docs/ECS部署指南.md` - 阿里云 ECS 部署指南
- `docs/飞书集成可行性分析.md` - 飞书集成方案分析
- `docs/飞书集成vs系统独立对比.md` - 集成方案对比

## 常见问题

### 审批中心无法加载数据

检查 Python 同步服务是否运行：
```bash
pm2 list | grep purchase-sync
pm2 logs purchase-sync --lines 20
```

确认环境变量 `APPROVAL_SYNC_URL` 配置正确（默认 `http://localhost:8001`）。

### 数据库迁移失败

确保使用 `npm run db:migrate:deploy` 而非 `npm run db:migrate`，后者会清空数据。

### 权限配置不生效

检查用户是否分配了权限模板。未分配模板的用户会使用角色默认权限。

### 项目筛选后无法恢复"全部"

已修复。确保 `lib/utils.ts` 中的 `setSelectValue` 函数正确处理空字符串。

## 更新日志

### 2026-06-15

- 新增审批中心模块（7 类审批数据同步）
- 新增客户管理模块
- 新增权限模板系统
- 新增字典管理、操作日志功能
- 新增工时确认功能（周工时、月度总结）
- 新增周报日历组件
- 项目管理添加分页功能（每页 20 条）
- 团队管理、用户管理添加查询/分组/排序功能
- 项目标签使用马卡龙配色
- 修复侧边栏导航高亮误判问题
- 修复项目筛选"全部类别"点击无效问题
- 优化布局：左边栏固定，右边栏独立滚动
- 更新项目名称映射（84 个真实项目）

### 2026-06-12

- 初始版本发布
- 日报填报、项目管理、团队管理核心功能
- 汇总看板、AI 助手
- Excel 数据导入
- 阿里云 ECS 部署
