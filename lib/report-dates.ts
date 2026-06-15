import { addDays } from "date-fns";
import { REPORT_BACKFILL_DAYS } from "@/lib/config";
import { formatDate, toDateOnly } from "@/lib/dates";
import { ValidationError } from "@/lib/errors";

export function getAllowedReportDateRange(reference = new Date()) {
  const today = toDateOnly(reference);
  const min = addDays(today, -REPORT_BACKFILL_DAYS);

  return {
    min,
    max: today,
    minStr: formatDate(min),
    maxStr: formatDate(today),
  };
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
