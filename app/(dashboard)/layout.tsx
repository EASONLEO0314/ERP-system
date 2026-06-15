import { PermissionLevel, PermissionResource } from "@prisma/client";
import { Suspense } from "react";
import { DashboardAlerts } from "@/components/alerts/dashboard-alerts";
import { AppSidebar } from "@/components/app-sidebar";
import { MobileNav } from "@/components/mobile-nav";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getLoginTodoCount, getLoginTodos } from "@/lib/actions/todos";
import { requireSessionUserOrRedirect } from "@/lib/auth";
import { hasPermission } from "@/lib/permission-service";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireSessionUserOrRedirect();
  const [
    canViewAnalytics,
    canViewProjects,
    canViewCustomers,
    canFillReports,
    canViewTeam,
    canManageUsers,
    canManageDictionaries,
    canViewAuditLog,
    canManagePermissions,
    todos,
    todoCount,
  ] = await Promise.all([
    hasPermission(user, PermissionResource.ANALYTICS, PermissionLevel.READ),
    hasPermission(user, PermissionResource.PROJECT, PermissionLevel.READ),
    hasPermission(user, PermissionResource.CUSTOMER, PermissionLevel.READ),
    hasPermission(user, PermissionResource.REPORT, PermissionLevel.EDIT, "fill"),
    hasPermission(user, PermissionResource.TEAM, PermissionLevel.READ),
    hasPermission(user, PermissionResource.USER, PermissionLevel.MANAGE),
    hasPermission(user, PermissionResource.DICTIONARY, PermissionLevel.MANAGE),
    hasPermission(user, PermissionResource.AUDIT_LOG, PermissionLevel.READ),
    hasPermission(user, PermissionResource.PERMISSION_TEMPLATE, PermissionLevel.MANAGE),
    getLoginTodos(),
    getLoginTodoCount(),
  ]);
  const allowedHrefs = [
    "/",
    "/messages",
    "/settings",
    canViewAnalytics ? "/analytics" : null,
    canViewProjects ? "/projects" : null,
    canViewCustomers ? "/customers" : null,
    canFillReports ? "/reports/new" : null,
    canFillReports ? "/reports/mine" : null,
    canViewTeam ? "/team" : null,
    canViewTeam || canViewAnalytics ? "/team/reviews" : null,
    canViewTeam ? "/approvals" : null,
    canManageUsers ? "/users" : null,
    canManageDictionaries ? "/settings/dictionaries" : null,
    canViewAuditLog ? "/settings/audit-log" : null,
    canManagePermissions ? "/settings/permissions" : null,
  ].filter((href): href is string => Boolean(href));

  return (
    <TooltipProvider>
      <div className="flex h-screen bg-muted/30">
        {/* 左边栏：固定定位 */}
        <div className="hidden md:block fixed left-0 top-0 h-screen w-64 border-r bg-card">
          <Suspense fallback={<div className="w-64 border-r bg-card" />}>
            <AppSidebar
              role={user.role}
              name={user.name ?? user.username ?? "用户"}
              allowedHrefs={allowedHrefs}
              todoCount={todoCount}
            />
          </Suspense>
        </div>
        
        {/* 右边栏：独立滚动 */}
        <div className="flex flex-1 flex-col h-screen overflow-y-auto md:ml-64 pb-16 md:pb-0">
          <DashboardAlerts todos={todos} todoCount={todoCount} />
          <main className="flex-1">{children}</main>
          <MobileNav role={user.role} allowedHrefs={allowedHrefs} todoCount={todoCount} />
        </div>
      </div>
    </TooltipProvider>
  );
}
