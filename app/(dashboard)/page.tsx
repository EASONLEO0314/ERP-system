import dynamic from "next/dynamic";
import { redirect } from "next/navigation";
import { SystemRole } from "@prisma/client";
import { AppHeader } from "@/components/app-header";

const MemberDashboardPreview = dynamic(
  () => import("@/components/insights/member-dashboard-preview").then(mod => ({ default: mod.MemberDashboardPreview })),
  { 
    loading: () => <div className="p-4">加载图表...</div>,
    ssr: false
  }
);
import { WeeklySummaryPanel } from "@/components/reports/weekly-summary-panel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSessionUser } from "@/lib/auth";
import { fetchDashboardPreview } from "@/lib/actions/insights";
import { getEmployeeWeeklySummary } from "@/lib/actions/hours-reviews";
import { getProjects } from "@/lib/actions/projects";
import { getMyReports } from "@/lib/actions/reports";

export default async function DashboardHomePage() {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role === SystemRole.SUPER_ADMIN || user.role === SystemRole.LEADER) {
    redirect("/analytics");
  }

  const [projects, reports, preview, weeklySummary] = await Promise.all([
    getProjects(),
    getMyReports(),
    fetchDashboardPreview(),
    getEmployeeWeeklySummary(),
  ]);

  const recentReports = reports.slice(0, 5);
  const totalHours = reports.reduce(
    (sum, report) =>
      sum + report.items.reduce((itemSum, item) => itemSum + item.hours, 0),
    0,
  );

  return (
    <>
      <AppHeader
        title="工作台"
        description="快速查看您的项目与近期日报"
      />
      <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">参与项目</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{projects.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">累计工时</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{totalHours} 小时</p>
            <p className="mt-1 text-xs text-muted-foreground">仅统计计工时明细</p>
          </CardContent>
        </Card>
        <Card className="sm:col-span-2 lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base">近期日报</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{recentReports.length}</p>
            <p className="mt-1 text-sm text-muted-foreground">最近 5 天记录</p>
          </CardContent>
        </Card>
      </div>
      <MemberDashboardPreview
        weekTotalHours={preview.weekTotalHours}
        dailyTrend={preview.dailyTrend}
        alerts={preview.alerts}
      />
      <div className="px-4 pb-8 sm:px-6">
        <WeeklySummaryPanel summary={weeklySummary} />
      </div>
    </>
  );
}
