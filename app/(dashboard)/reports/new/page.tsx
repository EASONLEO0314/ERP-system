import { AppHeader } from "@/components/app-header";
import { ReportForm } from "@/components/reports/report-form";
import { requireSessionUserOrRedirect } from "@/lib/auth";
import {
  getFillableProjects,
  getProxyFillableUsers,
  getReportFormConfig,
  getReportFormContext,
  getWorkStatuses,
} from "@/lib/actions/reports";

type NewReportPageProps = {
  searchParams: Promise<{ date?: string }>;
};

export default async function NewReportPage({ searchParams }: NewReportPageProps) {
  const user = await requireSessionUserOrRedirect();
  const { date: initialDate } = await searchParams;
  const [projects, workStatuses, proxyUsers, formConfig, formContext] = await Promise.all([
    getFillableProjects(),
    getWorkStatuses(),
    getProxyFillableUsers(),
    getReportFormConfig(),
    getReportFormContext(),
  ]);

  return (
    <>
      <AppHeader
        title="填写日报"
        description="每人每天一份日报，可包含多个项目明细"
      />
      <div className="pb-8 pt-2">
        <ReportForm
          projects={projects}
          workStatuses={workStatuses}
          proxyUsers={proxyUsers}
          formConfig={formConfig}
          userName={formContext.userName}
          departmentName={formContext.departmentName}
          workScheduleType={formContext.workScheduleType}
          standardDailyHours={formContext.standardDailyHours}
          actorUserId={user.id}
          initialDate={initialDate}
        />
      </div>
    </>
  );
}
