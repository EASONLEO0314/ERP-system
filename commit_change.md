# 更改记录

## 2026-06-11 - 添加审批中心模块

### 来源
从 `/Users/eason/code/ERP 系统/sidereus-ai` 项目迁移审批信息模块

### 新增文件
- `app/(dashboard)/approvals/page.tsx` - 审批中心页面

### 修改文件

#### `prisma/schema.prisma`
- 在 `PermissionResource` 枚举中添加 `APPROVAL`

#### `lib/permission-template-config.ts`
- 添加 `[PermissionResource.APPROVAL]: "审批中心"` 资源标签
- 将 `APPROVAL` 添加到数据权限组
- 为超级管理员添加审批中心管理权限
- 为项目负责人添加审批中心查看权限

#### `components/app-sidebar.tsx`
- 导入 `ClipboardCheck as ApprovalIcon` 图标
- 添加审批中心导航项：`{ title: "审批中心", href: "/approvals", icon: ApprovalIcon }`

#### `app/(dashboard)/layout.tsx`
- 在 `allowedHrefs` 数组中添加 `/approvals` 路由权限控制

### 功能说明
审批中心支持 7 种审批类型：
1. 采购申请 (purchase)
2. 居家办公 (home_office)
3. 请假申请 (leave)
4. 开票申请 (invoice)
5. 费用报销 (expense)
6. 付款申请 (payment)
7. 用章用印 (seal)

数据来源：`http://localhost:8000/api/approvals`（需启动 Python 同步服务）

---

## 2026-06-12 - 服务器部署与审批中心修复

### 部署到阿里云 ECS
- 服务器 IP: 39.105.105.248
- 安装 Node.js 20、PM2
- 部署 ERP 2.0 到 /var/www，使用 PM2 管理进程
- 配置 Nginx 反向代理（80 → 3000）
- 初始化数据库（9 个迁移）和演示数据

### 审批中心修复
- 部署 Python 同步服务（purchase-sync）到 /var/www/purchase-sync
- 同步本地 purchase.db 数据库到服务器，确保数据一致
- 修改前端 API 地址：localhost:8000 → 39.105.105.248:8001
- 修复 8000 端口冲突（被 gunicorn 占用），Python 服务改用 8001 端口
- 更新 CORS 配置，允许 39.105.105.248 跨域访问

### 修改文件
- `app/(dashboard)/approvals/page.tsx` - API 地址改为 39.105.105.248:8001
- `/Users/eason/code/飞书ERP集成/purchase-sync/app.py` - 端口改为 8001，CORS 添加服务器地址

### 服务器服务状态
- erp-2.0: PM2 管理，端口 3000
- purchase-sync: PM2 管理，端口 8001
- Nginx: 80 → 3000 反向代理
