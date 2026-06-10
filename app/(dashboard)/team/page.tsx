import { redirect } from "next/navigation";
import { SystemRole } from "@prisma/client";
import { AppHeader } from "@/components/app-header";
import { TeamManager } from "@/components/team/team-manager";
import { getSessionUser } from "@/lib/auth";
import {
  getDirectReports,
  getManageableProjectsForTeam,
  getDepartmentsForTeam,
} from "@/lib/actions/team";

export default async function TeamPage() {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role === SystemRole.MEMBER || user.role === SystemRole.SALES) {
    redirect("/");
  }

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
          user.role === SystemRole.SUPER_ADMIN
            ? "查看与管理全部执行人、销售及其项目分配"
            : "管理部门下属信息与项目分配"
        }
      />
      <TeamManager reports={reports} projects={projects} departments={departments} />
    </>
  );
}
