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
  Clock,
  FolderKanban,
  LayoutDashboard,
  PenSquare,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { title: "首页", href: "/", icon: LayoutDashboard },
  { title: "消息", href: "/messages", icon: Bell },
  { title: "看板", href: "/analytics", icon: BarChart3 },
  { title: "项目", href: "/projects", icon: FolderKanban },
  { title: "客户", href: "/customers", icon: Building2 },
  { title: "填报", href: "/reports/new", icon: PenSquare },
  { title: "日报", href: "/reports/mine", icon: ClipboardList },
  { title: "审批", href: "/approvals", icon: ClipboardCheck },
  { title: "工时", href: "/team/reviews", icon: Clock },
  { title: "团队", href: "/team", icon: Users },
  { title: "权限", href: "/settings/permissions", icon: ShieldCheck },
  { title: "设置", href: "/settings", icon: Settings },
];

export function MobileNav({
  allowedHrefs,
  todoCount = 0,
}: {
  role: SystemRole;
  allowedHrefs: string[];
  todoCount?: number;
}) {
  const pathname = usePathname();
  const navItems = items.filter((item) => allowedHrefs.includes(item.href));

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-background md:hidden max-h-[120px] overflow-y-auto">
      <div className="grid grid-cols-4 gap-1 px-2 py-2">
        {navItems.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== "/" && pathname.startsWith(item.href));

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex flex-col items-center rounded-md px-1 py-2 text-xs",
                active ? "bg-muted font-medium text-foreground" : "text-muted-foreground",
              )}
            >
              <item.icon className="mb-1 h-4 w-4" />
              {(item.href === "/" || item.href === "/messages") && todoCount > 0 ? (
                <span className="absolute top-1 right-2 h-2 w-2 rounded-full bg-amber-500" />
              ) : null}
              {item.title}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
