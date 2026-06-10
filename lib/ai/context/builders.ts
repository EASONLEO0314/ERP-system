import { subDays } from "date-fns";
import { formatDate, getWeekRange, toDateOnly } from "@/lib/dates";
import type { SessionUser } from "@/lib/permissions";
import { getAccessibleProjectIds } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getWeekScopeKey } from "@/lib/insights/utils";

export async function buildMemberWeeklyContext(user: SessionUser) {
  const { start, end } = getWeekRange();
  const items = await prisma.dailyReportItem.findMany({
    where: {
      report: { userId: user.id, reportDate: { gte: start, lte: end } },
    },
    include: {
      project: { select: { name: true } },
      workStatus: { select: { name: true, countHours: true } },
      report: { select: { reportDate: true } },
    },
  });

  return {
    user: { name: user.name, department: user.departmentName },
    week: getWeekScopeKey(),
    items: items.map((item) => ({
      date: formatDate(item.report.reportDate),
      project: item.project.name,
      workStatus: item.workStatus.name,
      countHours: item.workStatus.countHours,
      hours: item.hours,
      content: item.content,
    })),
  };
}

export async function buildAdminDigestContext(user: SessionUser) {
  const { start, end } = getWeekRange();
  const projectIds = await getAccessibleProjectIds(user);

  const items = await prisma.dailyReportItem.findMany({
    where: {
      projectId: { in: projectIds },
      workStatus: { countHours: true },
      report: { reportDate: { gte: start, lte: end } },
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
  });

  return {
    week: getWeekScopeKey(),
    totalHours: items.reduce((sum, item) => sum + item.hours, 0),
    items: items.slice(0, 200).map((item) => ({
      date: formatDate(item.report.reportDate),
      user: item.report.user.name,
      department: item.report.user.department?.name ?? null,
      project: item.project.name,
      projectCategory: item.project.category.name,
      projectLeader: item.project.leader.name,
      workStatus: item.workStatus.name,
      hours: item.hours,
      content: item.content,
    })),
  };
}

export async function buildProjectBriefContext(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      leader: { select: { name: true } },
      category: { select: { name: true } },
      phases: {
        orderBy: { phaseCode: "asc" },
        include: {
          milestones: { orderBy: { dueDate: "asc" } },
        },
      },
      memberNotes: {
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { user: { select: { name: true } } },
      },
    },
  });

  if (!project) {
    throw new Error("项目不存在");
  }

  const usedHours = await prisma.dailyReportItem.aggregate({
    where: { projectId, workStatus: { countHours: true } },
    _sum: { hours: true },
  });

  return {
    project: {
      name: project.name,
      code: project.code,
      category: project.category.name,
      status: project.status,
      budgetHours: project.budgetHours,
      usedHours: usedHours._sum.hours ?? 0,
      aiContext: project.aiContext,
      riskNotes: project.riskNotes,
      leader: project.leader.name,
    },
    milestones: project.phases.flatMap((phase) =>
      phase.milestones.map((milestone) => ({
        ...milestone,
        phaseName: phase.phaseName,
      })),
    ),
    memberNotes: project.memberNotes,
  };
}

export async function buildReportDraftContext(userId: string) {
  const since = subDays(toDateOnly(new Date()), 14);
  const reports = await prisma.dailyReport.findMany({
    where: { userId, reportDate: { gte: since } },
    include: {
      items: {
        include: {
          project: { select: { name: true, aiContext: true } },
          workStatus: { select: { name: true } },
        },
      },
    },
    orderBy: { reportDate: "desc" },
    take: 5,
  });

  const projects = await prisma.project.findMany({
    where: {
      status: "ACTIVE",
      OR: [{ members: { some: { userId } } }, { leaderId: userId }],
    },
    select: { name: true, aiContext: true },
  });

  return { recentReports: reports, fillableProjects: projects };
}
