import { PermissionLevel, PermissionResource, SystemRole } from "@prisma/client";
import { Suspense } from "react";
import { DashboardAlerts } from "@/components/alerts/dashboard-alerts";
import { AppSidebar } from "@/components/app-sidebar";
import { MobileNav } from "@/components/mobile-nav";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getLoginTodos } from "@/lib/actions/todos";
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
    canViewApprovals,
    todos,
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
    hasPermission(user, PermissionResource.APPROVAL, PermissionLevel.READ),
    getLoginTodos(),
  ]);
  const todoCount = todos.length;
  const allowedHrefs = [
    "/",
    "/messages",
    "/settings",
    canViewAnalytics ? "/analytics" : null,
    canViewProjects ? "/projects" : null,
    canViewCustomers ? "/customers" : null,
    canViewCustomers ? "/suppliers" : null,
    canFillReports ? "/reports/new" : null,
    canFillReports ? "/reports/mine" : null,
    canFillReports ? "/reports/mine/weekly-confirmation" : null,
    canViewTeam ? "/team" : null,
    canViewTeam || canViewAnalytics ? "/team/reviews" : null,
    canViewApprovals ? "/approvals" : null,
    canManageUsers ? "/users" : null,
    canManageUsers ? "/departments" : null,
    canManageUsers ? "/salary-calculator" : null,
    canManageUsers ? "/salary-snapshots" : null,
    canManageUsers ? "/settings/salary-rules" : null,
    canManageUsers ? "/settings/leave-rules" : null,
    canManageUsers ? "/settings/annual-leave-rules" : null,
    canManageUsers ? "/settings/sick-leave-rules" : null,
    canManageUsers ? "/hr/annual-leave-management" : null,
    canManageDictionaries ? "/settings/dictionaries" : null,
    canViewAuditLog ? "/settings/audit-log" : null,
    canManagePermissions ? "/settings/permissions" : null,
    canManageUsers ? "/categories" : null,
    user.role === SystemRole.SUPER_ADMIN ? "/settings/employee-pay-rules" : null,
  ].filter((href): href is string => Boolean(href));

  return (
    <TooltipProvider>
      <div className="flex h-screen bg-muted/30">
        <div className="fixed left-0 top-0 hidden h-screen w-64 border-r bg-card md:block">
          <Suspense fallback={<div className="w-64 border-r bg-card" />}>
            <AppSidebar
              role={user.role}
              name={user.name ?? user.username ?? "用户"}
              allowedHrefs={allowedHrefs}
              todoCount={todoCount}
            />
          </Suspense>
        </div>

        <div className="flex h-screen flex-1 flex-col overflow-y-auto pb-16 md:ml-64 md:pb-0">
          <DashboardAlerts todos={todos} todoCount={todoCount} />
          <main className="flex-1">{children}</main>
          <MobileNav role={user.role} allowedHrefs={allowedHrefs} todoCount={todoCount} />
        </div>
      </div>
    </TooltipProvider>
  );
}
