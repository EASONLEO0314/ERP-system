import { AppHeader } from "@/components/app-header";
import { ChangePasswordForm } from "@/components/settings/change-password-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSessionUser } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/config";

export default async function SettingsPage() {
  const user = await getSessionUser();

  return (
    <>
      <AppHeader title="个人设置" description="管理您的账号安全设置" />
      <div className="space-y-6 p-4 sm:p-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">个人信息</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-sm text-muted-foreground">姓名</p>
                <p className="font-medium">{user?.name ?? "-"}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">账号</p>
                <p className="font-medium">{user?.username ?? "-"}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">角色</p>
                <p className="font-medium">
                  {user?.role ? ROLE_LABELS[user.role] : "-"}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">部门</p>
                <p className="font-medium">{user?.departmentName ?? "未分配"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <ChangePasswordForm />
      </div>
    </>
  );
}
