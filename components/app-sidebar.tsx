"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SystemRole } from "@prisma/client";
import {
  BarChart3,
  Bell,
  Building2,
  ClipboardCheck,
  ClipboardList,
  FolderKanban,
  LayoutDashboard,
  PenSquare,
  ScrollText,
  Settings,
  ShieldCheck,
  Users,
  FileCheck as ApprovalIcon,
} from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";
import { ROLE_LABELS } from "@/lib/config";
import {

} from "@/lib/contextual-nav";
import { cn } from "@/lib/utils";
import { RoleBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type NavItem = {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefix?: boolean;
};

const navItems: NavItem[] = [
  { title: "工作台", href: "/", icon: LayoutDashboard },
  { title: "消息中心", href: "/messages", icon: Bell },
  { title: "汇总看板", href: "/analytics", icon: BarChart3 },
  { title: "项目管理", href: "/projects", icon: FolderKanban, matchPrefix: true },
  { title: "客户管理", href: "/customers", icon: Building2, matchPrefix: true },
  { title: "填写日报", href: "/reports/new", icon: PenSquare },
  { title: "我的日报", href: "/reports/mine", icon: ClipboardList },
  { title: "团队管理", href: "/team", icon: Users },
  { title: "工时确认", href: "/team/reviews", icon: ClipboardCheck },
  { title: "审批中心", href: "/approvals", icon: ApprovalIcon },
  { title: "用户管理", href: "/users", icon: Users },
  { title: "个人设置", href: "/settings", icon: Settings },
  { title: "字典管理", href: "/settings/dictionaries", icon: Settings },
  { title: "权限模板", href: "/settings/permissions", icon: ShieldCheck },
  { title: "操作日志", href: "/settings/audit-log", icon: ScrollText },
];

type AppSidebarProps = {
  role: SystemRole;
  name: string;
  allowedHrefs: string[];
  todoCount?: number;
};

export function AppSidebar({ role, name, allowedHrefs, todoCount = 0 }: AppSidebarProps) {
  const pathname = usePathname();
  const items = navItems.filter((item) => allowedHrefs.includes(item.href));


  return (
    <aside className="flex h-full w-64 flex-col bg-card">
      <div className="border-b px-6 py-5">
        <h1 className="text-lg font-semibold">日报管理系统</h1>
        <p className="mt-1 text-sm text-muted-foreground">{name}</p>
        <RoleBadge roleLabel={ROLE_LABELS[role]} roleKey={role} />
        {todoCount > 0 ? (
          <p className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-300">
            {todoCount} 项待办
          </p>
        ) : null}
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-4">
        {items.map((item) => {
          const active = item.matchPrefix
            ? pathname === item.href || pathname.startsWith(item.href + "/")
            : pathname === item.href;


          return (
            <div key={item.href}>
              <Link href={item.href}>
                <Button
                  variant={active ? "secondary" : "ghost"}
                  className={cn(
                    "h-9 w-full justify-start gap-2",
                    active && "font-medium ring-1 ring-primary/20",
                  )}
                >
                  <item.icon className={cn("h-4 w-4", active && "text-primary")} />
                  {item.title}
                  {item.href === "/messages" && todoCount > 0 && (
                    <Badge variant="destructive" className="ml-auto h-5 min-w-[20px] px-1 text-xs">
                      {todoCount}
                    </Badge>
                  )}
                </Button>
              </Link>
            </div>
          );
        })}
      </nav>
      <div className="border-t p-4">
        <LogoutButton className="w-full justify-start" label="退出登录" />
      </div>
    </aside>
  );
}
