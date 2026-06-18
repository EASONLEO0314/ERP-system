import { SystemRole } from "@prisma/client";
import { AppHeader } from "@/components/app-header";
import { EmployeePayRulesClient } from "@/components/settings/employee-pay-rules-client";
import { getSessionUser } from "@/lib/auth";

export default async function EmployeePayRulesPage() {
  const user = await getSessionUser();

  if (user?.systemRole !== SystemRole.SUPER_ADMIN) {
    return (
      <>
        <AppHeader
          title="员工计薪规则配置"
          description="只有超级管理员可以查看和编辑员工计薪规则。"
        />
        <div className="p-6 text-sm text-muted-foreground">
          当前账号无权访问员工计薪规则配置。
        </div>
      </>
    );
  }

  return (
    <>
      <AppHeader
        title="员工计薪规则配置"
        description="超级管理员维护员工类型、计薪模式和生效日期。"
      />
      <EmployeePayRulesClient />
    </>
  );
}
