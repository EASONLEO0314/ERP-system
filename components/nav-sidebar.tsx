"use client";

import Link from "next/link";
import { LayoutDashboard } from "lucide-react";

export function NavSidebar() {
  return (
    <nav className="flex flex-col gap-1">
      <Link
        href="/categories"
        className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted"
      >
        <LayoutDashboard className="h-4 w-4" />
        <span>类别业务规则</span>
      </Link>
    </nav>
  );
}

export default NavSidebar;
