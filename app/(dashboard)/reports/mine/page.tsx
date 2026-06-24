import { AppHeader } from "@/components/app-header";
import { MyMonthlySummaryPanel } from "@/components/reports/my-monthly-summary-panel";
import { MyReportsList } from "@/components/reports/my-reports-list";
import { WeeklySummaryPanel } from "@/components/reports/weekly-summary-panel";
import { Button } from "@/components/ui/button";
import { Calculator } from "lucide-react";
import Link from "next/link";
import {
  getEmployeeWeeklySummary,
  getMyMonthlySummaries,
} from "@/lib/actions/hours-reviews";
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

  const [
    reports,
    projects,
    workStatuses,
    formConfig,
    formContext,
    monthlySummary,
    weeklySummary,
    myMonthlySummaries,
  ] = await Promise.all([
    getMyReports(),
    getFillableProjects(),
    getWorkStatuses(),
    getReportFormConfig(),
    getReportFormContext(),
    getMonthlyReportSummary(year, month),
    getEmployeeWeeklySummary(),
    getMyMonthlySummaries(),
  ]);

  return (
    <>
      <AppHeader title="我的日报" description="按天查看、编辑和管理您的历史日报" />
      <div className="space-y-4 px-4 pb-8 sm:px-6">
        <div className="flex justify-between items-center">
          <WeeklySummaryPanel summary={weeklySummary} />
          <Button variant="outline" render={<Link href="/salary-calculator" />}>
            <Calculator className="h-4 w-4 mr-2" />
            薪资计算器
          </Button>
        </div>
        <MyMonthlySummaryPanel myMonthlySummaries={myMonthlySummaries} />
      </div>
      <MyReportsList
        reports={reports}
        projects={projects}
        workStatuses={workStatuses}
        formConfig={formConfig}
        userName={formContext.userName}
        departmentName={formContext.departmentName}
        workScheduleType={formContext.workScheduleType}
        standardDailyHours={formContext.standardDailyHours}
        monthlySummary={monthlySummary}
      />
    </>
  );
}
