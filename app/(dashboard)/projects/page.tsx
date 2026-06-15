import dynamic from "next/dynamic";
import { redirect } from "next/navigation";
import { PermissionLevel, PermissionResource, ProjectStatus, SystemRole } from "@prisma/client";
import { AppHeader } from "@/components/app-header";

const ProjectList = dynamic(
  () => import("@/components/projects/project-manager").then(mod => ({ default: mod.ProjectList })),
  { loading: () => <div className="p-6">加载项目列表...</div> }
);
import { getSessionUser } from "@/lib/auth";
import {
  getProjectCategories,
  getProjects,
  type ProjectListFilter,
} from "@/lib/actions/projects";
import { getCustomersForSelect } from "@/lib/actions/customers";
import { getLeaders } from "@/lib/actions/users";
import { hasPermission } from "@/lib/permission-service";

type ProjectsPageProps = {
  searchParams: Promise<{
    categoryId?: string;
    status?: string;
    createdFrom?: string;
    createdTo?: string;
    page?: string;
  }>;
};

export default async function ProjectsPage({ searchParams }: ProjectsPageProps) {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  const params = await searchParams;
  const [canReadProjects, canCreateProjects, canReadCustomers] = await Promise.all([
    hasPermission(user, PermissionResource.PROJECT, PermissionLevel.READ),
    hasPermission(user, PermissionResource.PROJECT, PermissionLevel.MANAGE, "create"),
    hasPermission(user, PermissionResource.CUSTOMER, PermissionLevel.READ),
  ]);
  if (!canReadProjects) {
    redirect("/");
  }

  const filter: ProjectListFilter = {
    categoryId: params.categoryId,
    status: Object.values(ProjectStatus).includes(params.status as ProjectStatus)
      ? (params.status as ProjectStatus)
      : undefined,
    createdFrom: params.createdFrom,
    createdTo: params.createdTo,
    page: params.page ? Number(params.page) : 1,
    pageSize: 20,
  };

  const [result, leaders, categories, customers] = await Promise.all([
    getProjects(filter),
    canCreateProjects ? getLeaders() : Promise.resolve([]),
    getProjectCategories(),
    canCreateProjects && canReadCustomers ? getCustomersForSelect() : Promise.resolve([]),
  ]);

  return (
    <>
      <AppHeader title="项目管理" description="查看与管理您有权限的项目" />
      <ProjectList
        projects={result.projects}
        total={result.total}
        page={result.page}
        pageSize={result.pageSize}
        systemRole={canCreateProjects ? SystemRole.SUPER_ADMIN : user.systemRole}
        leaders={leaders}
        categories={categories}
        customers={customers}
        initialFilters={filter}
      />
    </>
  );
}
