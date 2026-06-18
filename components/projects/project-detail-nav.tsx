"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import type { ContextualNavItem } from "@/lib/contextual-nav";

type ProjectDetailNavProps = {
  items: ContextualNavItem[];
};

export function ProjectDetailNav({ items }: ProjectDetailNavProps) {
  const [activeId, setActiveId] = useState("overview");

  useEffect(() => {
    function syncHash() {
      setActiveId(window.location.hash.replace("#", "") || "overview");
    }
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  return (
    <div className="sticky top-0 z-10 -mx-4 border-b bg-background/95 px-4 py-2 backdrop-blur md:hidden">
      <div className="flex gap-2 overflow-x-auto pb-1">
        {items.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              activeId === item.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-muted/50 text-muted-foreground",
            )}
          >
            {item.title}
          </Link>
        ))}
      </div>
    </div>
  );
}
