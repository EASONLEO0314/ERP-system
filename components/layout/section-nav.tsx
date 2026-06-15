"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import type { ContextualNavItem } from "@/lib/contextual-nav";

type SectionNavProps = {
  title: string;
  items: ContextualNavItem[];
  activeId?: string;
  className?: string;
};

export function SectionNav({ title, items, activeId, className }: SectionNavProps) {
  return (
    <nav
      className={cn(
        "rounded-xl border bg-card p-3 shadow-sm",
        className,
      )}
      aria-label={title}
    >
      <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <ul className="space-y-0.5">
        {items.map((item) => {
          const active = activeId === item.id;
          return (
            <li key={item.id}>
              <Link
                href={item.href}
                className={cn(
                  "block rounded-lg px-3 py-2 text-sm transition-colors",
                  active
                    ? "border-l-4 border-l-primary bg-primary/10 font-medium text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {item.title}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
