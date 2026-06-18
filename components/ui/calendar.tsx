"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

type CalendarProps = {
  mode?: "single";
  selected?: Date;
  onSelect?: (date: Date | undefined) => void;
  initialFocus?: boolean;
  className?: string;
};

function formatDateInputValue(date?: Date) {
  if (!date || Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function Calendar({ selected, onSelect, initialFocus, className }: CalendarProps) {
  return (
    <input
      type="date"
      autoFocus={initialFocus}
      value={formatDateInputValue(selected)}
      onChange={(event) => {
        onSelect?.(event.target.value ? new Date(`${event.target.value}T00:00:00`) : undefined);
      }}
      className={cn(
        "h-9 rounded-md border border-input bg-background px-3 py-1 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    />
  );
}

export { Calendar };
