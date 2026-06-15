import { redirect } from "next/navigation";
import { PermissionLevel, PermissionResource } from "@prisma/client";
import { AppHeader } from "@/components/app-header";
import { PermissionTemplateManager } from "@/components/settings/permission-template-manager";
import { getPermissionTemplates } from "@/lib/actions/permission-templates";
import { getSessionUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permission-service";

export default async function PermissionTemplatesPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  const allowed = await hasPermission(
    user,
    PermissionResource.PERMISSION_TEMPLATE,
    PermissionLevel.MANAGE,
  );
  if (!allowed) {
    redirect("/settings");
  }

  const data = await getPermissionTemplates();

  return (
    <>
      <AppHeader title="权限模板" description="创建权限模板并管理模板成员" />
      <PermissionTemplateManager data={data} />
    </>
  );
}
