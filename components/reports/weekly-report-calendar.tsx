"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

// ──── Types ────

type ReportEntry = {
  project: string;
  day: string; // "YYYY-MM-DD"
  hours: number;
};

type DailyReportRow = {
  id: string;
  reportDate: Date | string;
  items: Array<{
    project: { name: string };
    hours: number;
  }>;
};

type WeekDateInfo = {
  dayOfWeek: string;
  day: number | null;
  month: number;
  year: number;
  dateStr: string;
};

type WeeklyReportCalendarProps = {
  reports: DailyReportRow[];
  initialYear?: number;
  initialMonth?: number;
  onWeekChange?: (year: number, month: number, weekIndex: number) => void;
};

// ──── Constants ────

const DAY_NAMES = ["星期一", "星期二", "星期三", "星期四", "星期五", "星期六", "星期天"];

// ──── Helpers ────

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function fmtDate(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/** Convert Date.getDay() (0=Sun..6=Sat) to 1=Mon..7=Sun */
function toMonSunDow(date: Date): number {
  return ((date.getDay() + 6) % 7) + 1;
}

function computeWeekDates(year: number, month: number, weekIndex: number): WeekDateInfo[] {
  const totalDays = daysInMonth(year, month);
  const startDay = (weekIndex - 1) * 7 + 1;
  const endDay = Math.min(weekIndex * 7, totalDays);

  const result: WeekDateInfo[] = [];
  for (let dow = 1; dow <= 7; dow++) {
    let foundDay: number | null = null;
    for (let d = startDay; d <= endDay; d++) {
      const dt = new Date(year, month - 1, d);
      if (toMonSunDow(dt) === dow) {
        foundDay = d;
        break;
      }
    }
    result.push({
      dayOfWeek: DAY_NAMES[dow - 1],
      day: foundDay,
      month,
      year,
      dateStr: foundDay !== null ? fmtDate(year, month, foundDay) : "",
    });
  }
  return result;
}

function getWeeksInMonth(year: number, month: number): number {
  return Math.ceil(daysInMonth(year, month) / 7);
}

function formatDateStr(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return fmtDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

// ──── Component ────

export function WeeklyReportCalendar({
  reports,
  initialYear,
  initialMonth,
  onWeekChange,
}: WeeklyReportCalendarProps) {
  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1;

  const [year, setYear] = useState(initialYear ?? curYear);
  const [month, setMonth] = useState(initialMonth ?? curMonth);
  const [weekIndex, setWeekIndex] = useState(1);

  // Sync with parent-provided initial values
  useEffect(() => {
    if (initialYear !== undefined) setYear(initialYear);
    if (initialMonth !== undefined) setMonth(initialMonth);
    setWeekIndex(1);
  }, [initialYear, initialMonth]);

  // Clamp to current time: cannot navigate to future months
  const clampedYear = year > curYear ? curYear : Math.max(year, curYear - 20);
  const clampedMonth =
    clampedYear === curYear ? Math.min(month, curMonth) : Math.min(month, 12);
  const safeYear = clampedYear;
  const safeMonth = clampedYear === curYear ? clampedMonth : month;

  const weeksInMonth = getWeeksInMonth(safeYear, safeMonth);
  const safeWeekIndex = Math.min(weekIndex, weeksInMonth);

  // Convert reports to flat entries
  const entries: ReportEntry[] = useMemo(() => {
    return reports.flatMap((r) =>
      r.items.map((item) => ({
        project: item.project.name,
        day: formatDateStr(r.reportDate),
        hours: item.hours,
      })),
    );
  }, [reports]);

  // Current week dates
  const weekDates = useMemo(
    () => computeWeekDates(safeYear, safeMonth, safeWeekIndex),
    [safeYear, safeMonth, safeWeekIndex],
  );

  // Data matrix: project -> dateStr -> hours
  const { projects, dataMatrix } = useMemo(() => {
    const dateStrs = new Set(weekDates.filter((d) => d.day !== null).map((d) => d.dateStr));
    const projectSet = new Set<string>();
    const matrix: Record<string, Record<string, number>> = {};

    for (const entry of entries) {
      if (!dateStrs.has(entry.day)) continue;
      projectSet.add(entry.project);
      if (!matrix[entry.project]) matrix[entry.project] = {};
      matrix[entry.project][entry.day] =
        (matrix[entry.project][entry.day] ?? 0) + entry.hours;
    }

    return {
      projects: Array.from(projectSet).sort(),
      dataMatrix: matrix,
    };
  }, [entries, weekDates]);

  // Daily totals for footer
  const dailyTotals = useMemo(() => {
    const totals = new Array(7).fill(0);
    for (const proj of projects) {
      for (let i = 0; i < 7; i++) {
        const d = weekDates[i];
        if (d.day !== null && dataMatrix[proj]?.[d.dateStr]) {
          totals[i] += dataMatrix[proj][d.dateStr];
        }
      }
    }
    return totals;
  }, [projects, weekDates, dataMatrix]);

  const grandTotal = useMemo(() => dailyTotals.reduce((a, b) => a + b, 0), [dailyTotals]);

  // Navigation handlers
  const navigate = useCallback(
    (newYear: number, newMonth: number, newWeek: number) => {
      setYear(newYear);
      setMonth(newMonth);
      setWeekIndex(newWeek);
      onWeekChange?.(newYear, newMonth, newWeek);
    },
    [onWeekChange],
  );

  const prevWeek = () => {
    if (safeWeekIndex > 1) {
      navigate(safeYear, safeMonth, safeWeekIndex - 1);
    } else {
      let py = safeMonth === 1 ? safeYear - 1 : safeYear;
      let pm = safeMonth === 1 ? 12 : safeMonth - 1;
      // Clamp
      if (py > curYear) { py = curYear; pm = curMonth; }
      const maxW = getWeeksInMonth(py, pm);
      navigate(py, pm, maxW);
    }
  };

  const nextWeek = () => {
    if (safeWeekIndex < weeksInMonth) {
      navigate(safeYear, safeMonth, safeWeekIndex + 1);
    } else {
      const ny = safeMonth === 12 ? safeYear + 1 : safeYear;
      const nm = safeMonth === 12 ? 1 : safeMonth + 1;
      // Clamp to current
      if (ny > curYear) return;
      if (ny === curYear && nm > curMonth) return;
      navigate(ny, nm, 1);
    }
  };

  const prevMonth = () => {
    let py = safeMonth === 1 ? safeYear - 1 : safeYear;
    let pm = safeMonth === 1 ? 12 : safeMonth - 1;
    if (py > curYear) { py = curYear; pm = curMonth; }
    const maxW = getWeeksInMonth(py, pm);
    navigate(py, pm, Math.min(1, maxW));
  };

  const nextMonth = () => {
    const ny = safeMonth === 12 ? safeYear + 1 : safeYear;
    const nm = safeMonth === 12 ? 1 : safeMonth + 1;
    if (ny > curYear) return;
    if (ny === curYear && nm > curMonth) return;
    navigate(ny, nm, 1);
  };

  const setWeek = (idx: number) => {
    navigate(safeYear, safeMonth, Math.max(1, Math.min(idx, weeksInMonth)));
  };

  const handleYearChange = (newYear: number) => {
    const clamped = Math.min(newYear, curYear);
    const maxM = clamped === curYear ? curMonth : 12;
    const clampedM = Math.min(safeMonth, maxM);
    const maxW = getWeeksInMonth(clamped, clampedM);
    navigate(clamped, clampedM, Math.min(1, maxW));
  };

  const handleMonthChange = (newMonth: number) => {
    const maxM = safeYear === curYear ? curMonth : 12;
    const clampedM = Math.min(newMonth, maxM);
    const maxW = getWeeksInMonth(safeYear, clampedM);
    navigate(safeYear, clampedM, Math.min(1, maxW));
  };

  // Year options: curYear-20 to curYear
  const yearOptions = useMemo(() => {
    const opts: number[] = [];
    for (let y = curYear - 20; y <= curYear; y++) opts.push(y);
    return opts;
  }, [curYear]);

  // Month options: 1 to maxMonth
  const maxMonth = safeYear === curYear ? curMonth : 12;
  const monthOptions = useMemo(() => {
    const opts: number[] = [];
    for (let m = 1; m <= maxMonth; m++) opts.push(m);
    return opts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxMonth]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <CardTitle className="text-base">周报日历</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Navigation bar */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Month navigation */}
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-7 w-7"
              onClick={prevMonth}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <select
              className="h-7 rounded-md border bg-background px-2 text-sm font-semibold"
              value={safeYear}
              onChange={(e) => handleYearChange(Number(e.target.value))}
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}年
                </option>
              ))}
            </select>
            <select
              className="h-7 rounded-md border bg-background px-2 text-sm font-semibold"
              value={safeMonth}
              onChange={(e) => handleMonthChange(Number(e.target.value))}
            >
              {monthOptions.map((m) => (
                <option key={m} value={m}>
                  {m}月
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-7 w-7"
              onClick={nextMonth}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          {/* Week navigation */}
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-7 w-7"
              onClick={prevWeek}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-[60px] text-center text-sm font-medium text-muted-foreground">
              第 {safeWeekIndex} 周
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-7 w-7"
              onClick={nextWeek}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          {/* Week quick-select buttons */}
          <div className="ml-auto flex gap-1">
            {Array.from({ length: weeksInMonth }, (_, i) => i + 1).map((w) => (
              <Button
                key={w}
                type="button"
                variant={w === safeWeekIndex ? "default" : "outline"}
                size="sm"
                className="h-7 w-7 p-0 text-xs"
                onClick={() => setWeek(w)}
              >
                {w}
              </Button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="sticky left-0 z-10 bg-muted/50 min-w-[100px] max-w-[160px] text-left font-semibold">
                  项目
                </TableHead>
                {weekDates.map((d, i) => (
                  <TableHead key={i} className="text-center whitespace-nowrap">
                    <div>{d.dayOfWeek}</div>
                    {d.day !== null ? (
                      <span className="font-normal text-xs text-muted-foreground">
                        {d.month}/{d.day}
                      </span>
                    ) : null}
                  </TableHead>
                ))}
                <TableHead className="text-center font-semibold text-primary min-w-[60px]">
                  合计
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {projects.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={9}
                    className="py-8 text-center text-muted-foreground"
                  >
                    本周暂无工时数据
                  </TableCell>
                </TableRow>
              ) : (
                projects.map((proj) => {
                  let rowTotal = 0;
                  return (
                    <TableRow key={proj} className="hover:bg-muted/30">
                      <TableCell className="sticky left-0 z-10 bg-background font-medium min-w-[100px] max-w-[160px] truncate text-left">
                        {proj}
                      </TableCell>
                      {weekDates.map((d, i) => {
                        const h = d.day !== null ? dataMatrix[proj]?.[d.dateStr] : undefined;
                        if (h !== undefined && h > 0) rowTotal += h;
                        return (
                          <TableCell
                            key={i}
                            className={cn(
                              "text-center tabular-nums",
                              h === undefined || h === 0
                                ? "text-muted-foreground"
                                : "",
                            )}
                          >
                            {d.day !== null && h !== undefined && h > 0
                              ? h
                              : "\u2014"}
                          </TableCell>
                        );
                      })}
                      <TableCell className="text-center font-semibold text-primary tabular-nums">
                        {rowTotal > 0 ? rowTotal.toFixed(1) : "\u2014"}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
            {projects.length > 0 && (
              <tfoot>
                <TableRow className="border-t-2 bg-muted/30 hover:bg-muted/30">
                  <TableCell className="sticky left-0 z-10 bg-muted/30 text-sm text-muted-foreground font-medium">
                    小计
                  </TableCell>
                  {dailyTotals.map((val, i) => (
                    <TableCell
                      key={i}
                      className={cn(
                        "text-center tabular-nums font-medium",
                        weekDates[i].day === null || val === 0
                          ? "text-muted-foreground"
                          : "",
                      )}
                    >
                      {weekDates[i].day !== null && val > 0
                        ? val.toFixed(1)
                        : "\u2014"}
                    </TableCell>
                  ))}
                  <TableCell className="text-center font-semibold text-primary tabular-nums">
                    {grandTotal > 0 ? grandTotal.toFixed(1) : "\u2014"}
                  </TableCell>
                </TableRow>
              </tfoot>
            )}
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
