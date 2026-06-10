import { redirect } from "next/navigation";
import { SystemRole } from "@prisma/client";
import { AppHeader } from "@/components/app-header";
import { CustomerList } from "@/components/customers/customer-manager";
import { getSessionUser } from "@/lib/auth";
import { getCustomers, getSalesUsersForSelect } from "@/lib/actions/customers";

export default async function CustomersPage() {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  if (
    user.systemRole !== SystemRole.SUPER_ADMIN &&
    user.systemRole !== SystemRole.SALES
  ) {
    redirect("/");
  }

  const [customers, salesUsers] = await Promise.all([
    getCustomers(),
    getSalesUsersForSelect(),
  ]);

  return (
    <>
      <AppHeader title="客户管理" description="客户主数据与关联项目" />
      <CustomerList
        customers={customers}
        salesUsers={salesUsers}
        systemRole={user.systemRole}
        userId={user.id}
      />
    </>
  );
}
