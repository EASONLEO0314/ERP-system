import dynamic from "next/dynamic";
import { redirect } from "next/navigation";
import { PermissionLevel, PermissionResource, ProjectStatus, SystemRole } from "@prisma/client";
import { AppHeader } from "@/components/app-header";
import { BulkProjectImportDialog } from "@/components/projects/bulk-project-import-dialog";
import { QuickCreateProjectDialog } from "@/components/projects/quick-create-project-dialog";

const ProjectList = dynamic(
  () => import("@/components/projects/project-manager").then(mod => ({ default: mod.ProjectList })),
  {
    loading: () => <div className="p-6">加载项目列表...</div>,
    ssr: false  // 禁用服务端渲染
  }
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
    leaderId?: string; // 添加负责人筛选
    phase?: string;    // 添加项目阶段筛选
    subPhase?: string; // 添加子阶段筛选
    startDateFrom?: string; // 添加开始日期筛选
    startDateTo?: string;   // 添加开始日期筛选
    endDateFrom?: string;   // 添加结束日期筛选
    endDateTo?: string;     // 添加结束日期筛选
    customerType?: string;
    requirementClarity?: string;
    budgetStatus?: string;
    salesStage?: string;
    horizontalStatus?: string;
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
    // 扩展筛选条件
    leaderId: params.leaderId,
    phase: params.phase,
    subPhase: params.subPhase,
    startDateFrom: params.startDateFrom,
    startDateTo: params.startDateTo,
    endDateFrom: params.endDateFrom,
    endDateTo: params.endDateTo,
    customerType: params.customerType,
    requirementClarity: params.requirementClarity,
    budgetStatus: params.budgetStatus,
    salesStage: params.salesStage,
    horizontalStatus: params.horizontalStatus,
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
      {canCreateProjects && (
        <div className="px-6 pt-4 flex justify-end gap-2">
          <QuickCreateProjectDialog
            categories={categories}
            leaders={leaders}
            customers={customers}
          />
          <BulkProjectImportDialog />
        </div>
      )}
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
