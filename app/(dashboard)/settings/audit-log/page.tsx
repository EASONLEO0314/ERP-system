import { redirect } from "next/navigation";
import { SystemRole } from "@prisma/client";
import { AppHeader } from "@/components/app-header";
import { AuditLogViewer } from "@/components/settings/audit-log-viewer";
import { getSessionUser } from "@/lib/auth";
import { getAuditLogs, getAuditResources } from "@/lib/actions/audit";

type AuditLogPageProps = {
  searchParams: Promise<{ resource?: string; from?: string; to?: string }>;
};

export default async function AuditLogPage({ searchParams }: AuditLogPageProps) {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  if (user.systemRole !== SystemRole.SUPER_ADMIN) {
    redirect("/settings");
  }

  const params = await searchParams;
  const filter = {
    resource: params.resource,
    from: params.from,
    to: params.to,
  };

  const [logs, resources] = await Promise.all([
    getAuditLogs(filter),
    getAuditResources(),
  ]);

  return (
    <>
      <AppHeader title="操作日志" description="关键写操作留痕（只读）" />
      <AuditLogViewer logs={logs} resources={resources} initialFilter={filter} />
    </>
  );
}
