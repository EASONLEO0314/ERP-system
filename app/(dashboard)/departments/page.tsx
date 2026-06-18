import { redirect } from "next/navigation";
import { PermissionLevel, PermissionResource } from "@prisma/client";
import { AppHeader } from "@/components/app-header";
import { DepartmentManagement } from "@/components/departments/department-management";
import { getSessionUser } from "@/lib/auth";
import { getAllDepartments } from "@/lib/actions/departments";
import { hasPermission } from "@/lib/permission-service";

export default async function DepartmentManagementPage() {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  const canManageDepartments = await hasPermission(user, PermissionResource.USER, PermissionLevel.MANAGE);
  if (!canManageDepartments) {
    redirect("/");
  }

  const departments = await getAllDepartments();

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <AppHeader
        title="部门管理"
        description="管理组织架构及部门信息"
      />

      <DepartmentManagement initialDepartments={departments} />
    </div>
  );
}