import { AppHeader } from "@/components/app-header";
import { ChangePasswordForm } from "@/components/settings/change-password-form";

export default function SettingsPage() {
  return (
    <>
      <AppHeader title="个人设置" description="管理您的账号安全设置" />
      <div className="p-4 sm:p-6">
        <ChangePasswordForm />
      </div>
    </>
  );
}
