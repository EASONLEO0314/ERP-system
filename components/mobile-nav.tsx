"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SystemRole } from "@prisma/client";
import {
  getMobileNavigationItems,
  isNavigationItemActive,
} from "@/lib/navigation";
import { cn } from "@/lib/utils";

export function MobileNav({
  allowedHrefs,
  todoCount = 0,
}: {
  role: SystemRole;
  allowedHrefs: string[];
  todoCount?: number;
}) {
  const pathname = usePathname();
  const navItems = getMobileNavigationItems(allowedHrefs);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-background md:hidden">
      <div className="grid max-h-[120px] grid-cols-4 gap-1 overflow-y-auto px-2 py-2">
        {navItems.map((item) => {
          const active = isNavigationItemActive(item, pathname);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex min-w-0 flex-col items-center rounded-md px-1 py-2 text-xs",
                active ? "bg-muted font-medium text-foreground" : "text-muted-foreground",
              )}
            >
              <item.icon className="mb-1 h-4 w-4" />
              {item.href === "/messages" && todoCount > 0 ? (
                <span className="absolute right-2 top-1 h-2 w-2 rounded-full bg-amber-500" />
              ) : null}
              <span className="max-w-full truncate">{item.title}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
