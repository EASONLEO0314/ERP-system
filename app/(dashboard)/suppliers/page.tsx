import { redirect } from "next/navigation";
import { PermissionLevel, PermissionResource } from "@prisma/client";
import { AppHeader } from "@/components/app-header";
import { SupplierManager } from "@/components/suppliers/supplier-manager";
import { getSuppliers } from "@/lib/actions/suppliers";
import { getSessionUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permission-service";

export default async function SuppliersPage() {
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

  const suppliers = await getSuppliers();

  return (
    <>
      <AppHeader title="供应商列表" description="供应商主数据与银行信息" />
      <SupplierManager suppliers={suppliers} canManage={canManageCustomers} />
    </>
  );
}
