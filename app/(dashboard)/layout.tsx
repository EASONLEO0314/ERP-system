import { AppSidebar } from "@/components/app-sidebar";
import { MobileNav } from "@/components/mobile-nav";
import { TooltipProvider } from "@/components/ui/tooltip";
import { requireSessionUserOrRedirect } from "@/lib/auth";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireSessionUserOrRedirect();

  return (
    <TooltipProvider>
      <div className="flex min-h-screen bg-muted/30">
        <div className="hidden md:block">
          <AppSidebar role={user.role} name={user.name ?? user.username ?? "用户"} />
        </div>
        <div className="flex min-h-screen flex-1 flex-col pb-16 md:pb-0">
          <main className="flex-1">{children}</main>
          <MobileNav role={user.role} />
        </div>
      </div>
    </TooltipProvider>
  );
}
