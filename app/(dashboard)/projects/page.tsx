import { redirect } from "next/navigation";
import { ProjectStatus, SystemRole } from "@prisma/client";
import { AppHeader } from "@/components/app-header";
import { ProjectList } from "@/components/projects/project-manager";
import { getSessionUser } from "@/lib/auth";
import {
  getProjectCategories,
  getProjects,
  type ProjectListFilter,
} from "@/lib/actions/projects";
import { getCustomersForSelect } from "@/lib/actions/customers";
import { getLeaders } from "@/lib/actions/users";

type ProjectsPageProps = {
  searchParams: Promise<{
    categoryId?: string;
    status?: string;
    createdFrom?: string;
    createdTo?: string;
  }>;
};

export default async function ProjectsPage({ searchParams }: ProjectsPageProps) {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  const params = await searchParams;
  const filter: ProjectListFilter = {
    categoryId: params.categoryId,
    status: Object.values(ProjectStatus).includes(params.status as ProjectStatus)
      ? (params.status as ProjectStatus)
      : undefined,
    createdFrom: params.createdFrom,
    createdTo: params.createdTo,
  };

  const [projects, leaders, categories, customers] = await Promise.all([
    getProjects(filter),
    user.systemRole === SystemRole.SUPER_ADMIN ? getLeaders() : Promise.resolve([]),
    getProjectCategories(),
    user.systemRole === SystemRole.SUPER_ADMIN
      ? getCustomersForSelect()
      : Promise.resolve([]),
  ]);

  return (
    <>
      <AppHeader title="项目管理" description="查看与管理您有权限的项目" />
      <ProjectList
        projects={projects}
        systemRole={user.systemRole}
        leaders={leaders}
        categories={categories}
        customers={customers}
        initialFilters={filter}
      />
    </>
  );
}
