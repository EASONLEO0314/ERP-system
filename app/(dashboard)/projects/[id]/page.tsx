import { redirect } from "next/navigation";
import { PermissionLevel, PermissionResource, SystemRole } from "@prisma/client";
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
import { hasPermission } from "@/lib/permission-service";
import { canEditProject } from "@/lib/permissions";
import {
  getProjectMembersForPlan,
  getLeaderActiveProjectsForPlan,
} from "@/lib/actions/weekly-plans";

type ProjectDetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ProjectDetailPage({ params }: ProjectDetailPageProps) {
  const user = await getSessionUser();
  const { id } = await params;

  if (!user) {
    redirect("/login");
  }

  const project = await getProjectDetail(id);
  const [canManage, canManageAllProjects] = await Promise.all([
    canEditProject(user, { leaderId: project.leader.id }),
    hasPermission(user, PermissionResource.PROJECT, PermissionLevel.MANAGE),
  ]);

 const [reports, members, leaders, projectRoles, health, cachedBrief, customers, planMembers, fillableProjectsForPlan] =
   await Promise.all([
     canManage ? getProjectReports(id) : Promise.resolve([]),
     canManage ? getMembersForProject() : Promise.resolve([]),
     canManageAllProjects ? getLeaders() : Promise.resolve([]),
     canManage ? getProjectRoles() : Promise.resolve([]),
     computeProjectHealth(id),
     getCachedProjectBrief(id),
     canManage ? getCustomersForSelect() : Promise.resolve([]),
     canManage ? getProjectMembersForPlan(id) : Promise.resolve([]),
     canManage ? getLeaderActiveProjectsForPlan() : Promise.resolve([]),
   ]);

  const brief = cachedBrief
    ? { title: "项目简报", content: cachedBrief }
    : null;

  const planMembersMapped = planMembers.map((m) => ({
    userId: m.id,
    name: m.name,
  }));

  return (
    <>
      <AppHeader title="项目详情" description={project.name} />
      <ProjectDetailView
        project={project}
        reports={reports}
        availableMembers={members}
        systemRole={
          canManageAllProjects
            ? SystemRole.SUPER_ADMIN
            : canManage
              ? SystemRole.LEADER
              : user.role
        }
        leaders={leaders}
        projectRoles={projectRoles}
        health={health}
        cachedBrief={brief}
        customers={customers}
        planMembers={planMembersMapped}
        fillableProjectsForPlan={fillableProjectsForPlan}
      />
    </>
  );
}
