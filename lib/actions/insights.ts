"use server";

import { eachDayInRange, formatDate, getWeekRange, isWorkday } from "@/lib/dates";
import { WORKDAYS } from "@/lib/config";
import { requireSessionUser } from "@/lib/auth";
import { computeTeamWorkload } from "@/lib/insights/team-workload";
import { prisma } from "@/lib/prisma";

export async function fetchTeamWorkload(options?: {
  startDate?: string;
  endDate?: string;
}) {
  const user = await requireSessionUser();
  const { getTeamUserIds } = await import("@/lib/permissions");
  const teamUserIds = await getTeamUserIds(user);
  return computeTeamWorkload(user, {
    startDate: options?.startDate,
    endDate: options?.endDate,
    userIds: teamUserIds.length > 0 ? teamUserIds : undefined,
  });
}

export async function fetchDashboardPreview() {
  const user = await requireSessionUser();
  const { start, end } = getWeekRange();
  const workdays = eachDayInRange(start, end).filter((day) => isWorkday(day, WORKDAYS));

  const items = await prisma.dailyReportItem.findMany({
    where: {
      workStatus: { countHours: true },
      report: { userId: user.id, reportDate: { gte: start, lte: end } },
    },
    include: { report: { select: { reportDate: true } } },
  });

  const trendMap = new Map<string, number>();
  for (const item of items) {
    const key = formatDate(item.report.reportDate);
    trendMap.set(key, (trendMap.get(key) ?? 0) + item.hours);
  }

  const dailyTrend = Array.from(trendMap.entries())
    .map(([date, hours]) => ({ date, hours: Number(hours.toFixed(1)) }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const weekTotalHours = Number(
    items.reduce((sum, item) => sum + item.hours, 0).toFixed(1),
  );

  const filledDays = new Set(items.map((item) => formatDate(item.report.reportDate))).size;
  const alerts: string[] = [];

  if (filledDays < workdays.length) {
    alerts.push(`本周还有 ${workdays.length - filledDays} 个工作日未填报`);
  }

  if (weekTotalHours > 0 && weekTotalHours / Math.max(filledDays, 1) > 10) {
    alerts.push("近期日均工时偏高，请注意休息");
  }

  return { weekTotalHours, dailyTrend, alerts };
}
