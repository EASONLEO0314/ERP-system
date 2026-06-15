import { Suspense } from "react";
import dynamic from "next/dynamic";
import { redirect } from "next/navigation";
import { PermissionLevel, PermissionResource, PermissionScope, ProjectStatus } from "@prisma/client";

const AnalyticsDashboard = dynamic(
  () => import("@/components/analytics/analytics-dashboard").then(mod => ({ default: mod.AnalyticsDashboard })),
  { 
    loading: () => <div className="p-6">加载图表中...</div>,
    ssr: false
  }
);
import { AppHeader } from "@/components/app-header";
import { getSessionUser } from "@/lib/auth";
import { getAnalyticsData } from "@/lib/actions/analytics";
import { fetchTeamWorkload } from "@/lib/actions/insights";
import { formatDate, getWeekRange } from "@/lib/dates";
import { getPermissionScope, hasPermission } from "@/lib/permission-service";

type AnalyticsPageProps = {
  searchParams: Promise<{
    startDate?: string;
    endDate?: string;
    projectId?: string;
    userId?: string;
    departmentId?: string;
    categoryId?: string;
    projectStatus?: string;
    page?: string;
    tab?: string;
  }>;
};

export default async function AnalyticsPage({ searchParams }: AnalyticsPageProps) {
  const user = await getSessionUser();
  const params = await searchParams;

  if (!user) {
    redirect("/login");
  }

  const canViewAnalytics = await hasPermission(
    user,
    PermissionResource.ANALYTICS,
    PermissionLevel.READ,
  );
  if (!canViewAnalytics) {
    redirect("/");
  }
  const analyticsScope = await getPermissionScope(user, PermissionResource.ANALYTICS);

  const weekRange = getWeekRange();
  const startDate = params.startDate ?? formatDate(weekRange.start);
  const endDate = params.endDate ?? formatDate(weekRange.end);

  const projectStatus =
    params.projectStatus &&
    Object.values(ProjectStatus).includes(params.projectStatus as ProjectStatus)
      ? (params.projectStatus as ProjectStatus)
      : undefined;

  const [data, teamWorkload] = await Promise.all([
    getAnalyticsData({
      startDate,
      endDate,
      projectId: params.projectId,
      userId: params.userId,
      departmentId: params.departmentId,
      categoryId: params.categoryId,
      projectStatus,
      page: params.page ? Number(params.page) : 1,
    }),
    fetchTeamWorkload({ startDate, endDate }),
  ]);

  const initialTab = params.tab ?? "overview";

  return (
    <>
      <AppHeader
        title="汇总看板"
        description={
          analyticsScope === PermissionScope.ALL
            ? "全公司日报汇总、筛选与导出"
            : "您负责项目与团队的日报汇总、筛选与导出"
        }
      />
      <Suspense fallback={<div className="p-6">加载中...</div>}>
        <AnalyticsDashboard
          initialData={data}
          teamWorkload={teamWorkload}
          initialTab={initialTab}
          userRole={user.role}
        />
      </Suspense>
    </>
  );
}
