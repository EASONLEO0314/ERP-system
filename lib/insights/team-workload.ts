import { SystemRole, UserStatus } from "@prisma/client";
import { eachDayInRange, formatDate, getWeekRange, isWorkday } from "@/lib/dates";
import { WORKDAYS, WORKLOAD_STATUS_LABELS } from "@/lib/config";
import type { SessionUser } from "@/lib/permissions";
import { getAccessibleProjectIds } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export type TeamWorkloadRow = {
  userId: string;
  name: string;
  department: string | null;
  weekHours: number;
  workdays: number;
  filledDays: number;
  avgHours: number;
  status: keyof typeof WORKLOAD_STATUS_LABELS;
  statusLabel: string;
};

function classifyWorkload(avgHours: number, fillRate: number): TeamWorkloadRow["status"] {
  if (fillRate < 0.5) return "idle";
  if (avgHours < 4) return "low";
  if (avgHours > 10) return "high";
  return "normal";
}

export async function computeTeamWorkload(
  user: SessionUser,
  options?: { startDate?: string; endDate?: string; userIds?: string[] },
): Promise<TeamWorkloadRow[]> {
  const projectIds = await getAccessibleProjectIds(user);
  if (projectIds.length === 0) return [];

  const weekRange = getWeekRange();
  const start = options?.startDate ? new Date(options.startDate) : weekRange.start;
  const end = options?.endDate
    ? new Date(`${options.endDate}T23:59:59.999`)
    : weekRange.end;
  const workdays = eachDayInRange(start, end).filter((day) => isWorkday(day, WORKDAYS));

  const memberQuery = {
    projectId: { in: projectIds },
    user: {
      status: UserStatus.ACTIVE,
      systemRole: { in: [SystemRole.MEMBER, SystemRole.SALES] },
    },
    ...(options?.userIds?.length ? { userId: { in: options.userIds } } : {}),
  };

  const members = await prisma.projectMember.findMany({
    where: memberQuery,
    distinct: ["userId"],
    include: {
      user: {
        select: {
          id: true,
          name: true,
          department: { select: { name: true } },
        },
      },
    },
  });

  const userIds = members.map((m) => m.userId);
  if (userIds.length === 0) return [];

  const [items, reports] = await Promise.all([
    prisma.dailyReportItem.findMany({
      where: {
        projectId: { in: projectIds },
        workStatus: { countHours: true },
        report: { userId: { in: userIds }, reportDate: { gte: start, lte: end } },
      },
      include: { report: { select: { userId: true, reportDate: true } } },
    }),
    prisma.dailyReport.findMany({
      where: { userId: { in: userIds }, reportDate: { gte: start, lte: end } },
      select: { userId: true, reportDate: true },
    }),
  ]);

  const hoursByUser = new Map<string, number>();
  const filledByUser = new Map<string, Set<string>>();

  for (const item of items) {
    hoursByUser.set(item.report.userId, (hoursByUser.get(item.report.userId) ?? 0) + item.hours);
  }

  for (const report of reports) {
    const set = filledByUser.get(report.userId) ?? new Set<string>();
    set.add(formatDate(report.reportDate));
    filledByUser.set(report.userId, set);
  }

  return members
    .map(({ user: member }) => {
      const weekHours = Number((hoursByUser.get(member.id) ?? 0).toFixed(1));
      const filledDays = filledByUser.get(member.id)?.size ?? 0;
      const workdayCount = workdays.length;
      const avgHours = filledDays > 0 ? Number((weekHours / filledDays).toFixed(1)) : 0;
      const fillRate = workdayCount > 0 ? filledDays / workdayCount : 0;
      const status = classifyWorkload(avgHours, fillRate);

      return {
        userId: member.id,
        name: member.name,
        department: member.department?.name ?? null,
        weekHours,
        workdays: workdayCount,
        filledDays,
        avgHours,
        status,
        statusLabel: WORKLOAD_STATUS_LABELS[status],
      };
    })
    .sort((a, b) => b.weekHours - a.weekHours);
}
