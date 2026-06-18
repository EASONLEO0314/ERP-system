"use client";

import { cn } from "@/lib/utils";
import { REVIEW_STATUS_LABELS } from "@/lib/config";
import type { ReviewStatus } from "@prisma/client";

const toneStyles = {
  default: "border-transparent bg-secondary text-secondary-foreground",
  success: "border-l-4 border-l-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200",
  warning: "border-l-4 border-l-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200",
  danger: "border-l-4 border-l-red-500 bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200",
  info: "border-l-4 border-l-primary bg-primary/5 text-primary",
  pending: "border-l-4 border-l-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100",
  confirmed: "border-l-4 border-l-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100",
  approved: "border-l-4 border-l-blue-500 bg-blue-50 text-blue-900 dark:bg-blue-950/40 dark:text-blue-100",
} as const;

type StatusBadgeProps = {
  label: string;
  tone?: keyof typeof toneStyles;
  className?: string;
};

export function StatusBadge({ label, tone = "default", className }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium",
        toneStyles[tone],
        className,
      )}
    >
      {label}
    </span>
  );
}

export function ReviewStatusBadge({ status }: { status: ReviewStatus }) {
  const toneMap = {
    PENDING: "pending",
    CONFIRMED: "confirmed",
    APPROVED: "approved",
  } as const;

  return (
    <StatusBadge
      label={REVIEW_STATUS_LABELS[status]}
      tone={toneMap[status]}
    />
  );
}

export function PlannedProjectBadge({ className }: { className?: string }) {
  return (
    <StatusBadge
      label="本周计划"
      tone="info"
      className={className}
    />
  );
}

export function RoleBadge({
  roleLabel,
  roleKey,
}: {
  roleLabel: string;
  roleKey: keyof typeof roleToneMap;
}) {
  return (
    <StatusBadge
      label={roleLabel}
      tone={roleToneMap[roleKey]}
      className="mt-2"
    />
  );
}

const roleToneMap = {
  SUPER_ADMIN: "danger",
  LEADER: "warning",
  MEMBER: "info",
  SALES: "default",
} as const;
