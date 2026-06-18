import { WorkScheduleType } from "@prisma/client";
import { eachDayInRange, getWeekRange, isWorkday } from "@/lib/dates";
import { STANDARD_DAILY_HOURS, WORKDAYS } from "@/lib/config";
import { prisma } from "@/lib/prisma";

export function countWorkdaysInRange(start: Date, end: Date): number {
  return eachDayInRange(start, end).filter((day) => isWorkday(day, WORKDAYS)).length;
}

export function getExpectedWeeklyHours(
  workScheduleType: WorkScheduleType,
  standardDailyHours: number,
  weekStart: Date,
  weekEnd: Date,
): number {
  const workdays = countWorkdaysInRange(weekStart, weekEnd);
  const daily =
    workScheduleType === WorkScheduleType.FIXED
      ? standardDailyHours
      : STANDARD_DAILY_HOURS;
  return workdays * daily;
}

export async function getUserWeeklyCountableHours(
  userId: string,
  weekStart: Date,
  weekEnd: Date,
): Promise<number> {
  const result = await prisma.dailyReportItem.aggregate({
    where: {
      workStatus: { countHours: true },
      report: {
        userId,
        reportDate: { gte: weekStart, lte: weekEnd },
      },
    },
    _sum: { hours: true },
  });
  return Number((result._sum.hours ?? 0).toFixed(1));
}

export function calcOvertimeHours(actualHours: number, expectedHours: number): number {
  return Math.max(0, Number((actualHours - expectedHours).toFixed(1)));
}

export function getCurrentWeekRange() {
  return getWeekRange(new Date());
}
