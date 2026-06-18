"use client";

import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

type LogoutButtonProps = {
  label?: string;
  showIcon?: boolean;
  className?: string;
  variant?: "default" | "outline" | "ghost" | "destructive" | "secondary" | "link";
  size?: "default" | "xs" | "sm" | "lg" | "icon" | "icon-xs" | "icon-sm" | "icon-lg";
};

export function LogoutButton({
  label = "退出登录",
  showIcon = true,
  className,
  variant = "outline",
  size = "sm",
}: LogoutButtonProps) {
  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      className={className}
      onClick={() => signOut({ callbackUrl: "/login" })}
    >
      {showIcon ? <LogOut className="mr-2 h-4 w-4" /> : null}
      {label}
    </Button>
  );
}
