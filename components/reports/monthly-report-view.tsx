"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { MonthlyReportDay } from "@/lib/actions/reports";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type MonthlyReportViewProps = {
  initialYear: number;
  initialMonth: number;
  days: MonthlyReportDay[];
  filledCount: number;
  totalHours: number;
  onMonthChange?: (year: number, month: number) => void;
  loading?: boolean;
};

const WEEKDAY_LABELS = ["一", "二", "三", "四", "五", "六", "日"];

function getLeadingBlanks(year: number, month: number) {
  const firstDay = new Date(year, month - 1, 1).getDay();
  return firstDay === 0 ? 6 : firstDay - 1;
}

export function MonthlyReportView({
  initialYear,
  initialMonth,
  days,
  filledCount,
  totalHours,
  onMonthChange,
  loading = false,
}: MonthlyReportViewProps) {
  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);

  useEffect(() => {
    setYear(initialYear);
    setMonth(initialMonth);
  }, [initialYear, initialMonth]);

  const dayMap = useMemo(() => new Map(days.map((d) => [d.date, d])), [days]);
  const leadingBlanks = getLeadingBlanks(year, month);
  const monthDays = useMemo(() => {
    const count = new Date(year, month, 0).getDate();
    return Array.from({ length: count }, (_, i) => {
      const date = `${year}-${String(month).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`;
      return dayMap.get(date) ?? {
        date,
        filled: false,
        totalHours: 0,
        isLate: false,
        itemCount: 0,
      };
    });
  }, [dayMap, month, year]);

  function shiftMonth(delta: number) {
    const next = new Date(year, month - 1 + delta, 1);
    const nextYear = next.getFullYear();
    const nextMonth = next.getMonth() + 1;
    setYear(nextYear);
    setMonth(nextMonth);
    onMonthChange?.(nextYear, nextMonth);
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <div>
          <CardTitle className="text-base">月度填报概览</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            已填 {filledCount} 天 · 合计 {totalHours.toFixed(1)} 小时
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={loading}
            onClick={() => shiftMonth(-1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-24 text-center text-sm font-medium">
            {year} 年 {month} 月
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={loading}
            onClick={() => shiftMonth(1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="mb-2 grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
          {WEEKDAY_LABELS.map((label) => (
            <div key={label}>{label}</div>
          ))}
        </div>
        <div className={cn("grid grid-cols-7 gap-1", loading && "opacity-50")}>
          {Array.from({ length: leadingBlanks }).map((_, i) => (
            <div key={`blank-${i}`} className="aspect-square" />
          ))}
          {monthDays.map((day) => {
            const dayNum = Number(day.date.slice(-2));
            return (
              <div
                key={day.date}
                title={
                  day.filled
                    ? `${day.date}：${day.totalHours}h，${day.itemCount} 条${day.isLate ? "（迟交）" : ""}`
                    : `${day.date}：未填报`
                }
                className={cn(
                  "flex aspect-square flex-col items-center justify-center rounded-md border text-xs",
                  day.filled
                    ? day.isLate
                      ? "border-amber-300 bg-amber-50 text-amber-900"
                      : "border-emerald-300 bg-emerald-50 text-emerald-900"
                    : "border-dashed bg-muted/30 text-muted-foreground",
                )}
              >
                <span className="font-medium">{dayNum}</span>
                {day.filled ? (
                  <span className="text-[10px]">{day.totalHours}h</span>
                ) : null}
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted-foreground">
          <Badge variant="outline" className="border-emerald-300 bg-emerald-50 text-emerald-900">
            已填报
          </Badge>
          <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-900">
            迟交
          </Badge>
          <Badge variant="outline">未填报</Badge>
        </div>
      </CardContent>
    </Card>
  );
}
