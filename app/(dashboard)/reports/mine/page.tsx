import { AppHeader } from "@/components/app-header";
import { MyReportsList } from "@/components/reports/my-reports-list";
import {
  getFillableProjects,
  getMonthlyReportSummary,
  getMyReports,
  getReportFormConfig,
  getReportFormContext,
  getWorkStatuses,
} from "@/lib/actions/reports";

export default async function MyReportsPage() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  const [reports, projects, workStatuses, formConfig, formContext, monthlySummary] =
    await Promise.all([
      getMyReports(),
      getFillableProjects(),
      getWorkStatuses(),
      getReportFormConfig(),
      getReportFormContext(),
      getMonthlyReportSummary(year, month),
    ]);

  return (
    <>
      <AppHeader title="我的日报" description="按天查看、编辑和管理您的历史日报" />
      <MyReportsList
        reports={reports}
        projects={projects}
        workStatuses={workStatuses}
        formConfig={formConfig}
        userName={formContext.userName}
        departmentName={formContext.departmentName}
        monthlySummary={monthlySummary}
      />
    </>
  );
}
