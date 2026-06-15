import { redirect } from "next/navigation";
import { PermissionLevel, PermissionResource, SystemRole } from "@prisma/client";
import { AppHeader } from "@/components/app-header";
import { CustomerList } from "@/components/customers/customer-manager";
import { getSessionUser } from "@/lib/auth";
import { getCustomers, getSalesUsersForSelect } from "@/lib/actions/customers";
import { hasPermission } from "@/lib/permission-service";

export default async function CustomersPage() {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  const [canReadCustomers, canManageCustomers] = await Promise.all([
    hasPermission(user, PermissionResource.CUSTOMER, PermissionLevel.READ),
    hasPermission(user, PermissionResource.CUSTOMER, PermissionLevel.MANAGE),
  ]);

  if (!canReadCustomers) {
    redirect("/");
  }

  const [customers, salesUsers] = await Promise.all([
    getCustomers(),
    canManageCustomers ? getSalesUsersForSelect() : Promise.resolve([]),
  ]);

  return (
    <>
      <AppHeader title="客户管理" description="客户主数据与关联项目" />
      <CustomerList
        customers={customers}
        salesUsers={salesUsers}
        systemRole={canManageCustomers ? SystemRole.SUPER_ADMIN : user.systemRole}
        userId={user.id}
      />
    </>
  );
}
