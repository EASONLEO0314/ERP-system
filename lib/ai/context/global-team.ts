import { ProjectStatus, SystemRole, UserStatus } from "@prisma/client";
import { endOfMonth, startOfMonth, subDays } from "date-fns";
import { formatDate, getWeekRange } from "@/lib/dates";
import type { SessionUser } from "@/lib/permissions";
import {
  getAccessibleProjectIds,
  getAccessibleUserIds,
  getTeamUserIds,
} from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { computeTeamWorkload } from "@/lib/insights/team-workload";

export type GlobalTeamRange = "week" | "month" | "all" | "custom";

export type GlobalTeamContextOptions = {
  range: GlobalTeamRange;
  startDate?: string;
  endDate?: string;
  detailLimit?: number;
};

function resolveDateRange(options: GlobalTeamContextOptions) {
  const week = getWeekRange();
  if (options.range === "week") {
    return { start: week.start, end: week.end, label: "本周" };
  }
  if (options.range === "month") {
    const now = new Date();
    return {
      start: startOfMonth(now),
      end: endOfMonth(now),
      label: "本月",
    };
  }
  if (options.range === "custom" && options.startDate && options.endDate) {
    return {
      start: new Date(options.startDate),
      end: new Date(`${options.endDate}T23:59:59.999`),
      label: `${options.startDate} 至 ${options.endDate}`,
    };
  }
  const now = new Date();
  return {
    start: subDays(now, 90),
    end: now,
    label: "近90天摘要",
  };
}

export async function buildGlobalTeamContext(
  user: SessionUser,
  options: GlobalTeamContextOptions,
) {
  const { start, end, label } = resolveDateRange(options);
  const detailLimit = options.detailLimit ?? 300;

  const [accessibleUserIds, accessibleProjectIds, teamUserIds] = await Promise.all([
    getAccessibleUserIds(user),
    getAccessibleProjectIds(user),
    getTeamUserIds(user),
  ]);

  const users = await prisma.user.findMany({
    where: { id: { in: accessibleUserIds }, status: UserStatus.ACTIVE },
    select: {
      id: true,
      name: true,
      systemRole: true,
      department: { select: { name: true } },
      jobLevel: { select: { code: true, name: true } },
    },
  });

  const projects = await prisma.project.findMany({
    where: { id: { in: accessibleProjectIds } },
    select: {
      id: true,
      name: true,
      code: true,
      status: true,
      budgetHours: true,
      riskNotes: true,
      category: { select: { name: true } },
      leader: { select: { name: true } },
      members: {
        include: {
          user: {
            select: { name: true, department: { select: { name: true } } },
          },
          projectRole: { select: { name: true } },
        },
      },
    },
  });

  const items = await prisma.dailyReportItem.findMany({
    where: {
      projectId: { in: accessibleProjectIds },
      workStatus: { countHours: true },
      report: {
        userId: { in: accessibleUserIds },
        reportDate: { gte: start, lte: end },
      },
    },
    include: {
      project: {
        select: {
          name: true,
          category: { select: { name: true } },
          leader: { select: { name: true } },
        },
      },
      workStatus: { select: { name: true } },
      report: {
        include: {
          user: {
            select: {
              name: true,
              department: { select: { name: true } },
            },
          },
        },
      },
    },
    orderBy: { report: { reportDate: "desc" } },
  });

  const totalHours = items.reduce((sum, item) => sum + item.hours, 0);
  const userHoursMap = new Map<string, number>();
  const projectHoursMap = new Map<string, number>();

  for (const item of items) {
    const uid = item.report.user.name;
    userHoursMap.set(uid, (userHoursMap.get(uid) ?? 0) + item.hours);
    projectHoursMap.set(item.project.name, (projectHoursMap.get(item.project.name) ?? 0) + item.hours);
  }

  const workload = await computeTeamWorkload(user, {
    startDate: formatDate(start),
    endDate: formatDate(end),
    userIds: teamUserIds.length > 0 ? teamUserIds : undefined,
  });

  const highLoad = workload.filter((w) => w.status === "high");
  const lowLoad = workload.filter((w) => w.status === "idle" || w.status === "low");

  const detailItems = items.slice(0, detailLimit).map((item) => ({
    date: formatDate(item.report.reportDate),
    user: item.report.user.name,
    department: item.report.user.department?.name ?? null,
    workStatus: item.workStatus.name,
    project: item.project.name,
    projectCategory: item.project.category.name,
    projectLeader: item.project.leader.name,
    hours: item.hours,
    content: item.content.slice(0, 200),
  }));

  const orgTree = users
    .filter(
      (u) =>
        u.systemRole === SystemRole.MEMBER ||
        u.systemRole === SystemRole.LEADER ||
        u.systemRole === SystemRole.SALES,
    )
    .map((u) => ({
      name: u.name,
      department: u.department?.name ?? null,
      systemRole: u.systemRole,
      jobLevel: u.jobLevel ? `${u.jobLevel.code} · ${u.jobLevel.name}` : null,
    }));

  return {
    range: label,
    period: { start: formatDate(start), end: formatDate(end) },
    summary: {
      teamSize: users.length,
      totalHours: Number(totalHours.toFixed(1)),
      activeProjects: projects.filter((p) => p.status === ProjectStatus.ACTIVE).length,
      highLoadCount: highLoad.length,
      lowLoadCount: lowLoad.length,
      highLoadMembers: highLoad.map((w) => w.name),
      lowLoadMembers: lowLoad.map((w) => w.name),
    },
    userHours: Array.from(userHoursMap.entries())
      .map(([name, hours]) => ({ name, hours: Number(hours.toFixed(1)) }))
      .sort((a, b) => b.hours - a.hours),
    projectHours: Array.from(projectHoursMap.entries())
      .map(([name, hours]) => ({ name, hours: Number(hours.toFixed(1)) }))
      .sort((a, b) => b.hours - a.hours),
    projects: projects.map((p) => {
      const used = projectHoursMap.get(p.name) ?? 0;
      return {
        name: p.name,
        code: p.code,
        category: p.category.name,
        status: p.status,
        leader: p.leader.name,
        budgetHours: p.budgetHours,
        usedHours: used,
        riskNotes: p.riskNotes,
        members: p.members.map((m) => ({
          name: m.user.name,
          department: m.user.department?.name ?? null,
          projectRole: m.projectRole.name,
        })),
      };
    }),
    workload: workload.map((w) => ({
      name: w.name,
      department: w.department,
      hours: w.weekHours,
      status: w.statusLabel,
      fillDays: w.filledDays,
    })),
    organization: orgTree,
    recentItems: detailItems,
    truncated: items.length > detailLimit,
    totalItemCount: items.length,
  };
}
