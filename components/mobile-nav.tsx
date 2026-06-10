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
  Settings,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { title: "首页", href: "/", icon: LayoutDashboard, roles: [SystemRole.MEMBER, SystemRole.SALES] },
  { title: "看板", href: "/analytics", icon: BarChart3, roles: [SystemRole.SUPER_ADMIN, SystemRole.LEADER] },
  { title: "项目", href: "/projects", icon: FolderKanban, roles: [SystemRole.SUPER_ADMIN, SystemRole.LEADER, SystemRole.MEMBER, SystemRole.SALES] },
  { title: "客户", href: "/customers", icon: Building2, roles: [SystemRole.SUPER_ADMIN, SystemRole.SALES] },
  { title: "填报", href: "/reports/new", icon: PenSquare, roles: [SystemRole.SUPER_ADMIN, SystemRole.LEADER, SystemRole.MEMBER, SystemRole.SALES] },
  { title: "日报", href: "/reports/mine", icon: ClipboardList, roles: [SystemRole.SUPER_ADMIN, SystemRole.LEADER, SystemRole.MEMBER, SystemRole.SALES] },
  { title: "团队", href: "/team", icon: Users, roles: [SystemRole.SUPER_ADMIN, SystemRole.LEADER] },
  { title: "设置", href: "/settings", icon: Settings, roles: [SystemRole.SUPER_ADMIN, SystemRole.LEADER, SystemRole.MEMBER, SystemRole.SALES] },
];

export function MobileNav({ role }: { role: SystemRole }) {
  const pathname = usePathname();
  const navItems = items.filter((item) => item.roles.includes(role));

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-background md:hidden">
      <div className="grid grid-cols-4 gap-1 px-2 py-2">
        {navItems.slice(0, 4).map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== "/" && pathname.startsWith(item.href));

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center rounded-md px-1 py-2 text-xs",
                active ? "bg-muted font-medium text-foreground" : "text-muted-foreground",
              )}
            >
              <item.icon className="mb-1 h-4 w-4" />
              {item.title}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
