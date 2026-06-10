"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SystemRole } from "@prisma/client";
import {
  BarChart3,
  Building2,
  ClipboardList,
  FolderKanban,
  LayoutDashboard,
  PenSquare,
  ScrollText,
  Settings,
  Users,
} from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";
import { ROLE_LABELS } from "@/lib/config";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type NavItem = {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: SystemRole[];
};

const navItems: NavItem[] = [
  {
    title: "工作台",
    href: "/",
    icon: LayoutDashboard,
    roles: [SystemRole.SUPER_ADMIN, SystemRole.LEADER, SystemRole.MEMBER, SystemRole.SALES],
  },
  {
    title: "汇总看板",
    href: "/analytics",
    icon: BarChart3,
    roles: [SystemRole.SUPER_ADMIN, SystemRole.LEADER],
  },
  {
    title: "项目管理",
    href: "/projects",
    icon: FolderKanban,
    roles: [SystemRole.SUPER_ADMIN, SystemRole.LEADER, SystemRole.MEMBER, SystemRole.SALES],
  },
  {
    title: "客户管理",
    href: "/customers",
    icon: Building2,
    roles: [SystemRole.SUPER_ADMIN, SystemRole.SALES],
  },
  {
    title: "填写日报",
    href: "/reports/new",
    icon: PenSquare,
    roles: [SystemRole.SUPER_ADMIN, SystemRole.LEADER, SystemRole.MEMBER, SystemRole.SALES],
  },
  {
    title: "我的日报",
    href: "/reports/mine",
    icon: ClipboardList,
    roles: [SystemRole.SUPER_ADMIN, SystemRole.LEADER, SystemRole.MEMBER, SystemRole.SALES],
  },
  {
    title: "团队管理",
    href: "/team",
    icon: Users,
    roles: [SystemRole.SUPER_ADMIN, SystemRole.LEADER],
  },
  {
    title: "用户管理",
    href: "/users",
    icon: Users,
    roles: [SystemRole.SUPER_ADMIN],
  },
  {
    title: "个人设置",
    href: "/settings",
    icon: Settings,
    roles: [SystemRole.SUPER_ADMIN, SystemRole.LEADER, SystemRole.MEMBER, SystemRole.SALES],
  },
  {
    title: "字典管理",
    href: "/settings/dictionaries",
    icon: Settings,
    roles: [SystemRole.SUPER_ADMIN],
  },
  {
    title: "操作日志",
    href: "/settings/audit-log",
    icon: ScrollText,
    roles: [SystemRole.SUPER_ADMIN],
  },
];

type AppSidebarProps = {
  role: SystemRole;
  name: string;
};

export function AppSidebar({ role, name }: AppSidebarProps) {
  const pathname = usePathname();
  const items = navItems.filter((item) => item.roles.includes(role));

  return (
    <aside className="flex h-full w-64 flex-col border-r bg-card">
      <div className="border-b px-6 py-5">
        <h1 className="text-lg font-semibold">日报管理系统</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {name} · {ROLE_LABELS[role]}
        </p>
      </div>
      <nav className="flex-1 space-y-1 p-4">
        {items.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== "/" && pathname.startsWith(item.href));

          return (
            <Link key={item.href} href={item.href}>
              <Button
                variant={active ? "secondary" : "ghost"}
                className={cn("w-full justify-start gap-2", active && "font-medium")}
              >
                <item.icon className="h-4 w-4" />
                {item.title}
              </Button>
            </Link>
          );
        })}
      </nav>
      <div className="border-t p-4">
        <LogoutButton className="w-full justify-start" label="退出登录" />
      </div>
    </aside>
  );
}
