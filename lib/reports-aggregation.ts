import { Prisma, ProjectStatus, SystemRole, UserStatus } from "@prisma/client";
import {
  eachDayInRange,
  formatDate,
  getWeekRange,
  isWorkday,
} from "@/lib/dates";
import { WORKDAYS } from "@/lib/config";
import { getAccessibleProjectIds, getTeamUserIds, type SessionUser } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { isLateSubmission } from "@/lib/report-dates";

export type ReportFilter = {
  startDate?: string;
  endDate?: string;
  projectId?: string;
  userId?: string;
  departmentId?: string;
  categoryId?: string;
  projectStatus?: ProjectStatus;
  page?: number;
  pageSize?: number;
  sortBy?: "date" | "hours" | "createdAt";
  sortOrder?: "asc" | "desc";
};

export type ReportLineItem = {
  id: string;
  date: Date;
  hours: number;
  content: string;
  workStatusName: string;
  countHours: boolean;
  submittedAt: Date;
  isLate: boolean;
  filledByName: string | null;
  user: {
    id: string;
    name: string;
    departmentName: string | null;
  };
  project: {
    id: string;
    name: string;
    code: string | null;
    leaderName: string;
    categoryName: string;
    status: ProjectStatus;
  };
};

export async function buildReportItemWhere(user: SessionUser, filter: ReportFilter) {
  const accessibleProjectIds = await getAccessibleProjectIds(user);

  if (accessibleProjectIds.length === 0) {
    return { id: "none" } as const;
  }

  if (filter.projectId && !accessibleProjectIds.includes(filter.projectId)) {
    return { id: "none" } as const;
  }

  const reportWhere: Prisma.DailyReportWhereInput = {};

  if (filter.userId) {
    reportWhere.userId = filter.userId;
  }

  if (filter.startDate || filter.endDate) {
    reportWhere.reportDate = {};
    if (filter.startDate) {
      reportWhere.reportDate.gte = new Date(filter.startDate);
    }
    if (filter.endDate) {
      reportWhere.reportDate.lte = new Date(`${filter.endDate}T23:59:59.999`);
    }
  }

  if (filter.departmentId) {
    reportWhere.user = { departmentId: filter.departmentId };
  }

  const projectFilter: Prisma.ProjectWhereInput = {
    id: filter.projectId ?? { in: accessibleProjectIds },
  };
  if (filter.categoryId) {
    projectFilter.categoryId = filter.categoryId;
  }
  if (filter.projectStatus) {
    projectFilter.status = filter.projectStatus;
  }

  const where: Prisma.DailyReportItemWhereInput = {
    project: projectFilter,
    report: reportWhere,
  };

  return where;
}

function mapReportItem(
  item: {
    id: string;
    hours: number;
    content: string;
    workStatus: { name: string; countHours: boolean };
    project: {
      id: string;
      name: string;
      code: string | null;
      status: ProjectStatus;
      leader: { name: string };
      category: { name: string };
    };
    report: {
      reportDate: Date;
      submittedAt: Date;
      filledBy: { name: string } | null;
      user: {
        id: string;
        name: string;
        department: { name: string } | null;
      };
    };
  },
): ReportLineItem {
  return {
    id: item.id,
    date: item.report.reportDate,
    hours: item.hours,
    content: item.content,
    workStatusName: item.workStatus.name,
    countHours: item.workStatus.countHours,
    submittedAt: item.report.submittedAt,
    isLate: isLateSubmission(item.report.reportDate, item.report.submittedAt),
    filledByName: item.report.filledBy?.name ?? null,
    user: {
      id: item.report.user.id,
      name: item.report.user.name,
      departmentName: item.report.user.department?.name ?? null,
    },
    project: {
      id: item.project.id,
      name: item.project.name,
      code: item.project.code,
      leaderName: item.project.leader.name,
      categoryName: item.project.category.name,
      status: item.project.status,
    },
  };
}

export async function getFilteredReports(user: SessionUser, filter: ReportFilter) {
  const page = filter.page ?? 1;
  const pageSize = filter.pageSize ?? 20;
  const sortBy = filter.sortBy ?? "date";
  const sortOrder = filter.sortOrder ?? "desc";
  const where = await buildReportItemWhere(user, filter);

  if ("id" in where && where.id === "none") {
    return { items: [] as ReportLineItem[], total: 0, page, pageSize };
  }

  const orderBy: Prisma.DailyReportItemOrderByWithRelationInput =
    sortBy === "hours"
      ? { hours: sortOrder }
      : sortBy === "createdAt"
        ? { report: { submittedAt: sortOrder } }
        : { report: { reportDate: sortOrder } };

  const [rawItems, total] = await Promise.all([
    prisma.dailyReportItem.findMany({
      where,
      include: {
        workStatus: { select: { name: true, countHours: true } },
        project: {
          select: {
            id: true,
            name: true,
            code: true,
            status: true,
            leader: { select: { name: true } },
            category: { select: { name: true } },
          },
        },
        report: {
          include: {
            filledBy: { select: { name: true } },
            user: {
              select: {
                id: true,
                name: true,
                department: { select: { name: true } },
              },
            },
          },
        },
      },
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.dailyReportItem.count({ where }),
  ]);

  return {
    items: rawItems.map(mapReportItem),
    total,
    page,
    pageSize,
  };
}

export async function getAnalyticsSummary(user: SessionUser, filter: ReportFilter) {
  const where = await buildReportItemWhere(user, filter);

  if ("id" in where && where.id === "none") {
    return {
      totalHours: 0,
      averageHoursPerPerson: 0,
      activeProjectCount: 0,
      unfilledCount: 0,
      unfilledUsers: [] as { id: string; name: string; departmentName: string | null }[],
      projectHours: [] as { name: string; hours: number }[],
      userHours: [] as { name: string; departmentName: string | null; hours: number }[],
      departmentHours: [] as { department: string; hours: number }[],
      trend: [] as { date: string; hours: number }[],
    };
  }

  const weekRange = getWeekRange();
  const workWhere: Prisma.DailyReportItemWhereInput = {
    ...where,
    workStatus: { countHours: true },
  };

  const items = await prisma.dailyReportItem.findMany({
    where: workWhere,
    include: {
      project: { select: { id: true, name: true, status: true } },
      report: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              department: { select: { name: true } },
            },
          },
        },
      },
    },
  });

  const totalHours = items.reduce((sum, item) => sum + item.hours, 0);
  const userHoursMap = new Map<string, { name: string; departmentName: string | null; hours: number }>();
  const projectHoursMap = new Map<string, { name: string; hours: number }>();
  const departmentHoursMap = new Map<string, number>();
  const trendMap = new Map<string, number>();

  for (const item of items) {
    const userId = item.report.user.id;
    const existing = userHoursMap.get(userId) ?? {
      name: item.report.user.name,
      departmentName: item.report.user.department?.name ?? null,
      hours: 0,
    };
    existing.hours += item.hours;
    userHoursMap.set(userId, existing);

    const projectEntry = projectHoursMap.get(item.project.id) ?? {
      name: item.project.name,
      hours: 0,
    };
    projectEntry.hours += item.hours;
    projectHoursMap.set(item.project.id, projectEntry);

    const deptName = item.report.user.department?.name ?? "未分配";
    departmentHoursMap.set(deptName, (departmentHoursMap.get(deptName) ?? 0) + item.hours);

    const dateKey = formatDate(item.report.reportDate);
    trendMap.set(dateKey, (trendMap.get(dateKey) ?? 0) + item.hours);
  }

  const accessibleProjectIds = await getAccessibleProjectIds(user);
  const activeProjectCount = await prisma.project.count({
    where: { id: { in: accessibleProjectIds }, status: ProjectStatus.ACTIVE },
  });

  const unfilledUsers = await getUnfilledUsers(user, weekRange.start, weekRange.end);

  return {
    totalHours: Number(totalHours.toFixed(1)),
    averageHoursPerPerson:
      userHoursMap.size > 0 ? Number((totalHours / userHoursMap.size).toFixed(1)) : 0,
    activeProjectCount,
    unfilledCount: unfilledUsers.length,
    unfilledUsers,
    projectHours: Array.from(projectHoursMap.values())
      .map((p) => ({ ...p, hours: Number(p.hours.toFixed(1)) }))
      .sort((a, b) => b.hours - a.hours),
    userHours: Array.from(userHoursMap.values())
      .map((u) => ({ ...u, hours: Number(u.hours.toFixed(1)) }))
      .sort((a, b) => b.hours - a.hours),
    departmentHours: Array.from(departmentHoursMap.entries())
      .map(([department, hours]) => ({ department, hours: Number(hours.toFixed(1)) }))
      .sort((a, b) => b.hours - a.hours),
    trend: Array.from(trendMap.entries())
      .map(([date, hours]) => ({ date, hours: Number(hours.toFixed(1)) }))
      .sort((a, b) => a.date.localeCompare(b.date)),
  };
}

export async function getUnfilledUsers(user: SessionUser, start: Date, end: Date) {
  const workdays = eachDayInRange(start, end).filter((day) => isWorkday(day, WORKDAYS));
  if (workdays.length === 0) return [];

  let targetUserIds: string[];
  if (user.systemRole === SystemRole.SUPER_ADMIN) {
    const all = await prisma.user.findMany({
      where: { status: UserStatus.ACTIVE, systemRole: { in: [SystemRole.MEMBER, SystemRole.SALES] } },
      select: { id: true, name: true, department: { select: { name: true } } },
    });
    targetUserIds = all.map((u) => u.id);
  } else if (user.systemRole === SystemRole.LEADER) {
    targetUserIds = await getTeamUserIds(user);
  } else {
    return [];
  }

  const reports = await prisma.dailyReport.findMany({
    where: {
      userId: { in: targetUserIds },
      reportDate: { gte: start, lte: end },
    },
    select: { userId: true, reportDate: true },
  });

  const filled = new Map<string, Set<string>>();
  for (const report of reports) {
    const set = filled.get(report.userId) ?? new Set<string>();
    set.add(formatDate(report.reportDate));
    filled.set(report.userId, set);
  }

  const users = await prisma.user.findMany({
    where: { id: { in: targetUserIds }, status: UserStatus.ACTIVE },
    select: { id: true, name: true, department: { select: { name: true } } },
  });

  return users
    .filter((u) => {
      const filledDays = filled.get(u.id)?.size ?? 0;
      return filledDays < workdays.length;
    })
    .map((u) => ({
      id: u.id,
      name: u.name,
      departmentName: u.department?.name ?? null,
    }));
}

export async function getFilterOptions(user: SessionUser) {
  const projectIds = await getAccessibleProjectIds(user);

  const [projects, users, departments, categories] = await Promise.all([
    prisma.project.findMany({
      where: { id: { in: projectIds } },
      select: { id: true, name: true, status: true, categoryId: true },
      orderBy: { name: "asc" },
    }),
    prisma.user.findMany({
      where: {
        status: UserStatus.ACTIVE,
        OR: [
          { memberships: { some: { projectId: { in: projectIds } } } },
          { ledProjects: { some: { id: { in: projectIds } } } },
        ],
      },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.department.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.projectCategory.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return { projects, users, departments, categories };
}

export async function getTeamSummary(
  user: SessionUser,
  filter: Pick<ReportFilter, "startDate" | "endDate">,
) {
  const teamUserIds = await getTeamUserIds(user);
  if (teamUserIds.length === 0) {
    return {
      memberCount: 0,
      totalHours: 0,
      memberHours: [] as { name: string; hours: number }[],
      departmentHours: [] as { department: string; hours: number }[],
    };
  }

  const reportWhere: Prisma.DailyReportWhereInput = {
    userId: { in: teamUserIds },
  };
  if (filter.startDate || filter.endDate) {
    reportWhere.reportDate = {};
    if (filter.startDate) reportWhere.reportDate.gte = new Date(filter.startDate);
    if (filter.endDate) {
      reportWhere.reportDate.lte = new Date(`${filter.endDate}T23:59:59.999`);
    }
  }

  const items = await prisma.dailyReportItem.findMany({
    where: {
      workStatus: { countHours: true },
      report: reportWhere,
    },
    include: {
      report: {
        include: {
          user: {
            select: { name: true, department: { select: { name: true } } },
          },
        },
      },
    },
  });

  const memberHoursMap = new Map<string, number>();
  const deptMap = new Map<string, number>();
  let totalHours = 0;

  for (const item of items) {
    totalHours += item.hours;
    const name = item.report.user.name;
    memberHoursMap.set(name, (memberHoursMap.get(name) ?? 0) + item.hours);
    const dept = item.report.user.department?.name ?? "未分配";
    deptMap.set(dept, (deptMap.get(dept) ?? 0) + item.hours);
  }

  return {
    memberCount: teamUserIds.length,
    totalHours: Number(totalHours.toFixed(1)),
    memberHours: Array.from(memberHoursMap.entries())
      .map(([name, hours]) => ({ name, hours: Number(hours.toFixed(1)) }))
      .sort((a, b) => b.hours - a.hours),
    departmentHours: Array.from(deptMap.entries())
      .map(([department, hours]) => ({ department, hours: Number(hours.toFixed(1)) }))
      .sort((a, b) => b.hours - a.hours),
  };
}

export type TeamAnalyticsSummary = {
  departmentLabel: string | null;
  teamSize: number;
  totalHours: number;
  averageHoursPerPerson: number;
  fillRate: number;
  unfilledUsers: Array<{ id: string; name: string; departmentName: string | null }>;
  memberHours: Array<{ name: string; hours: number }>;
  projectHours: Array<{ name: string; hours: number }>;
  departmentHours: Array<{ department: string; hours: number }>;
};

export async function getTeamAnalyticsSummary(
  user: SessionUser,
  filter: Pick<ReportFilter, "startDate" | "endDate">,
): Promise<TeamAnalyticsSummary> {
  const teamUserIds = await getTeamUserIds(user);
  const weekRange = getWeekRange();
  const start = filter.startDate ? new Date(filter.startDate) : weekRange.start;
  const end = filter.endDate
    ? new Date(`${filter.endDate}T23:59:59.999`)
    : weekRange.end;
  const workdays = eachDayInRange(start, end).filter((day) => isWorkday(day, WORKDAYS));

  const empty: TeamAnalyticsSummary = {
    departmentLabel: user.departmentName ?? null,
    teamSize: 0,
    totalHours: 0,
    averageHoursPerPerson: 0,
    fillRate: 0,
    unfilledUsers: [],
    memberHours: [],
    projectHours: [],
    departmentHours: [],
  };

  if (teamUserIds.length === 0) return empty;

  const accessibleProjectIds = await getAccessibleProjectIds(user);

  const [items, weekReports, users] = await Promise.all([
    prisma.dailyReportItem.findMany({
      where: {
        workStatus: { countHours: true },
        projectId: { in: accessibleProjectIds },
        report: {
          userId: { in: teamUserIds },
          reportDate: { gte: start, lte: end },
        },
      },
      include: {
        project: { select: { id: true, name: true } },
        report: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                department: { select: { name: true } },
              },
            },
          },
        },
      },
    }),
    prisma.dailyReport.findMany({
      where: { userId: { in: teamUserIds }, reportDate: { gte: start, lte: end } },
      select: { userId: true, reportDate: true },
    }),
    prisma.user.findMany({
      where: { id: { in: teamUserIds }, status: UserStatus.ACTIVE },
      select: { id: true, name: true, department: { select: { name: true } } },
    }),
  ]);

  const memberHoursMap = new Map<string, number>();
  const projectHoursMap = new Map<string, number>();
  const deptMap = new Map<string, number>();
  let totalHours = 0;

  for (const item of items) {
    totalHours += item.hours;
    const name = item.report.user.name;
    memberHoursMap.set(name, (memberHoursMap.get(name) ?? 0) + item.hours);
    projectHoursMap.set(
      item.project.name,
      (projectHoursMap.get(item.project.name) ?? 0) + item.hours,
    );
    const dept = item.report.user.department?.name ?? "未分配";
    deptMap.set(dept, (deptMap.get(dept) ?? 0) + item.hours);
  }

  const filledByUser = new Map<string, Set<string>>();
  for (const report of weekReports) {
    const set = filledByUser.get(report.userId) ?? new Set<string>();
    set.add(formatDate(report.reportDate));
    filledByUser.set(report.userId, set);
  }

  const unfilledUsers = users
    .filter((u) => {
      const filledDays = filledByUser.get(u.id)?.size ?? 0;
      return workdays.length > 0 && filledDays < workdays.length;
    })
    .map((u) => ({
      id: u.id,
      name: u.name,
      departmentName: u.department?.name ?? null,
    }));

  const totalFilledSlots = users.reduce(
    (sum, u) => sum + (filledByUser.get(u.id)?.size ?? 0),
    0,
  );
  const expectedSlots = users.length * workdays.length;
  const fillRate = expectedSlots > 0 ? totalFilledSlots / expectedSlots : 0;

  return {
    departmentLabel: user.departmentName ?? null,
    teamSize: users.length,
    totalHours: Number(totalHours.toFixed(1)),
    averageHoursPerPerson:
      users.length > 0 ? Number((totalHours / users.length).toFixed(1)) : 0,
    fillRate,
    unfilledUsers,
    memberHours: Array.from(memberHoursMap.entries())
      .map(([name, hours]) => ({ name, hours: Number(hours.toFixed(1)) }))
      .sort((a, b) => b.hours - a.hours),
    projectHours: Array.from(projectHoursMap.entries())
      .map(([name, hours]) => ({ name, hours: Number(hours.toFixed(1)) }))
      .sort((a, b) => b.hours - a.hours),
    departmentHours: Array.from(deptMap.entries())
      .map(([department, hours]) => ({ department, hours: Number(hours.toFixed(1)) }))
      .sort((a, b) => b.hours - a.hours),
  };
}
