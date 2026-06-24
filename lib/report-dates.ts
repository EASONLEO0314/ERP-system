import { addDays, startOfWeek } from "date-fns";
import { REPORT_BACKFILL_DAYS } from "@/lib/config";
import { formatDate, toDateOnly } from "@/lib/dates";
import { ValidationError } from "@/lib/errors";

export function getAllowedReportDateRange(reference = new Date()) {
  const today = toDateOnly(reference);
  const currentWeekStart = startOfWeek(today, { weekStartsOn: 1 });
  const previousWeekDeadline = addDays(currentWeekStart, 1);
  const min =
    reference < previousWeekDeadline
      ? addDays(currentWeekStart, -7)
      : currentWeekStart;

  return {
    min,
    max: today,
    minStr: formatDate(min),
    maxStr: formatDate(today),
  };
}

export function getWeeklyReportEditDeadline(reportDate: Date) {
  const weekStart = startOfWeek(toDateOnly(reportDate), { weekStartsOn: 1 });
  return addDays(weekStart, 8);
}

export function canMemberEditReportDate(date: Date, reference = new Date()) {
  const value = toDateOnly(date);
  const today = toDateOnly(reference);

  if (value > today) {
    return false;
  }

  return reference < getWeeklyReportEditDeadline(value);
}

export function assertFillableReportDate(date: Date, reference = new Date()) {
  const { min, max } = getAllowedReportDateRange(reference);
  const value = toDateOnly(date);

  if (value > max) {
    throw new ValidationError("不能填报未来日期");
  }

  if (value < min) {
    throw new ValidationError(
      REPORT_BACKFILL_DAYS === 0
        ? "仅允许填报今天"
        : `仅允许补填最近 ${REPORT_BACKFILL_DAYS} 天的日报`,
    );
  }
}

export function isLateSubmission(reportDate: Date, submittedAt: Date) {
  return formatDate(submittedAt) !== formatDate(reportDate);
}

export function getYesterdayDateString(reference = new Date()) {
  return formatDate(addDays(toDateOnly(reference), -1));
}
