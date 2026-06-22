"use client";

import { memo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SystemRole } from "@prisma/client";
import { ChevronDown, ChevronRight } from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RoleBadge } from "@/components/ui/status-badge";
import { ROLE_LABELS } from "@/lib/config";
import {
  getVisibleNavigationSections,
  isNavigationItemActive,
  type NavigationSection,
  type NavigationItem,
} from "@/lib/navigation";
import { cn } from "@/lib/utils";

type AppSidebarProps = {
  role: SystemRole;
  name: string;
  allowedHrefs: string[];
  todoCount?: number;
};

export const AppSidebar = memo(function AppSidebar({
  role,
  name,
  allowedHrefs,
  todoCount = 0,
}: AppSidebarProps) {
  const pathname = usePathname();
  const sections = getVisibleNavigationSections(allowedHrefs);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    () => getDefaultExpandedSections(sections, pathname),
  );

  function toggleSection(title: string) {
    setExpandedSections((current) => {
      const next = new Set(current);
      if (next.has(title)) {
        next.delete(title);
      } else {
        next.add(title);
      }
      return next;
    });
  }

  return (
    <aside className="flex h-full w-64 flex-col bg-card">
      <div className="border-b px-6 py-5">
        <h1 className="text-lg font-semibold">ERP 系统</h1>
        <p className="mt-1 text-sm text-muted-foreground">{name}</p>
        <RoleBadge roleLabel={ROLE_LABELS[role]} roleKey={role} />
        {todoCount > 0 ? (
          <p className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-300">
            {todoCount} 项待办
          </p>
        ) : null}
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto p-4">
        {sections.map((section) => (
          <SidebarSection
            key={section.title}
            title={section.title}
            items={section.items}
            pathname={pathname}
            todoCount={todoCount}
            expanded={expandedSections.has(section.title)}
            onToggle={() => toggleSection(section.title)}
          />
        ))}
      </nav>

      <div className="border-t p-4">
        <LogoutButton className="w-full justify-start" label="退出登录" />
      </div>
    </aside>
  );
});

function SidebarSection({
  title,
  items,
  pathname,
  todoCount,
  expanded,
  onToggle,
}: {
  title: string;
  items: NavigationItem[];
  pathname: string;
  todoCount: number;
  expanded: boolean;
  onToggle: () => void;
}) {
  const sectionActive = items.some((item) => isNavigationItemActive(item, pathname));
  const SectionIcon = items[0]?.icon;

  return (
    <section className="space-y-1.5">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={onToggle}
        className={cn(
          "flex h-9 w-full items-center gap-2 rounded-md px-2 text-left text-sm transition-colors hover:bg-muted",
          sectionActive ? "font-medium text-foreground" : "text-muted-foreground",
        )}
      >
        {SectionIcon ? <SectionIcon className="h-4 w-4 shrink-0" /> : null}
        <span className="min-w-0 flex-1 truncate">{title}</span>
        {expanded ? (
          <ChevronDown className="h-4 w-4 shrink-0" />
        ) : (
          <ChevronRight className="h-4 w-4 shrink-0" />
        )}
      </button>

      {expanded ? (
        <div className="space-y-1 pl-4">
          {items.map((item) => {
            const active = isNavigationItemActive(item, pathname);

            return (
              <Link key={item.href} href={item.href}>
                <Button
                  variant={active ? "secondary" : "ghost"}
                  className={cn(
                    "h-8 w-full justify-start gap-2 text-sm",
                    active && "font-medium ring-1 ring-primary/20",
                  )}
                >
                  <item.icon className={cn("h-4 w-4", active && "text-primary")} />
                  <span className="truncate">{item.title}</span>
                  {item.href === "/messages" && todoCount > 0 ? (
                    <Badge variant="destructive" className="ml-auto h-5 min-w-[20px] px-1 text-xs">
                      {todoCount}
                    </Badge>
                  ) : null}
                </Button>
              </Link>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}

function getDefaultExpandedSections(sections: NavigationSection[], pathname: string) {
  const expanded = new Set<string>();
  for (const section of sections) {
    if (section.items.some((item) => isNavigationItemActive(item, pathname))) {
      expanded.add(section.title);
    }
  }
  return expanded;
}
