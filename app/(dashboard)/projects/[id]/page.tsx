import { redirect } from "next/navigation";
import { SystemRole } from "@prisma/client";
import { AppHeader } from "@/components/app-header";
import { ProjectDetailView } from "@/components/projects/project-manager";
import { getSessionUser } from "@/lib/auth";
import {
  getProjectDetail,
  getProjectReports,
  getProjectRoles,
} from "@/lib/actions/projects";
import { getCachedProjectBrief } from "@/lib/actions/ai";
import { getCustomersForSelect } from "@/lib/actions/customers";
import { getLeaders, getMembersForProject } from "@/lib/actions/users";
import { computeProjectHealth } from "@/lib/insights/project-health";

type ProjectDetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ProjectDetailPage({ params }: ProjectDetailPageProps) {
  const user = await getSessionUser();
  const { id } = await params;

  if (!user) {
    redirect("/login");
  }

  const canManage =
    user.systemRole === SystemRole.SUPER_ADMIN || user.systemRole === SystemRole.LEADER;

  const [project, reports, members, leaders, projectRoles, health, cachedBrief, customers] =
    await Promise.all([
      getProjectDetail(id),
      canManage ? getProjectReports(id) : Promise.resolve([]),
      canManage ? getMembersForProject() : Promise.resolve([]),
      user.systemRole === SystemRole.SUPER_ADMIN ? getLeaders() : Promise.resolve([]),
      canManage ? getProjectRoles() : Promise.resolve([]),
      computeProjectHealth(id),
      getCachedProjectBrief(id),
      canManage ? getCustomersForSelect() : Promise.resolve([]),
    ]);

  return (
    <>
      <AppHeader title="项目详情" description={project.name} />
      <ProjectDetailView
        project={project}
        reports={reports}
        availableMembers={members}
        systemRole={user.systemRole}
        leaders={leaders}
        projectRoles={projectRoles}
        health={health}
        cachedBrief={cachedBrief}
        customers={customers}
      />
    </>
  );
}
