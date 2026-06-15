import { redirect } from "next/navigation";
import { PermissionLevel, PermissionResource, PermissionScope } from "@prisma/client";
import { AppHeader } from "@/components/app-header";
import { TeamManager } from "@/components/team/team-manager";
import { getSessionUser } from "@/lib/auth";
import {
  getDirectReports,
  getManageableProjectsForTeam,
  getDepartmentsForTeam,
} from "@/lib/actions/team";
import { getPermissionScope, hasPermission } from "@/lib/permission-service";

export default async function TeamPage() {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  const canViewTeam = await hasPermission(user, PermissionResource.TEAM, PermissionLevel.READ);
  if (!canViewTeam) {
    redirect("/");
  }
  const teamScope = await getPermissionScope(user, PermissionResource.TEAM);

  const [reports, projects, departments] = await Promise.all([
    getDirectReports(),
    getManageableProjectsForTeam(),
    getDepartmentsForTeam(),
  ]);

  return (
    <>
      <AppHeader
        title="团队管理"
        description={
          teamScope === PermissionScope.ALL
            ? "查看与管理全部执行人、销售及其项目分配"
            : "管理部门下属信息与项目分配"
        }
      />
      <TeamManager reports={reports} projects={projects} departments={departments} />
    </>
  );
}
