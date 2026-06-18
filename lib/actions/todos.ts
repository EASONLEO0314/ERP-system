"use server";

import { ProjectStatus, ReviewStatus, SystemRole } from "@prisma/client";
import { requireSessionUser } from "@/lib/auth";
import { REPORT_BACKFILL_DAYS, WORKDAYS } from "@/lib/config";
import { formatDate, getDayRange, getWeekRange, isWorkday } from "@/lib/dates";
import { computeProjectHealth } from "@/lib/insights/project-health";
import { prisma } from "@/lib/prisma";
import { getUnfilledUsers } from "@/lib/reports-aggregation";
import { getEmployeeWeeklySummary, getPendingReviewCount } from "@/lib/actions/hours-reviews";

export type LoginTodoItem = {
  id: string;
  type:
    | "unfilled_report"
    | "pending_review"
    | "work_issue"
    | "weekly_summary"
    | "monthly_summary";
  title: string;
  description: string;
  href: string;
  level: "info" | "warning" | "danger";
};

export async function getLoginTodos(): Promise<LoginTodoItem[]> {
  const user = await requireSessionUser();
  const todos: LoginTodoItem[] = [];

  if (user.systemRole === SystemRole.LEADER || user.systemRole === SystemRole.SUPER_ADMIN) {
    const { start, end } = getWeekRange();
    const unfilled = await getUnfilledUsers(user, start, end);
    for (const member of unfilled) {
      todos.push({
        id: `unfilled-${member.id}`,
        type: "unfilled_report",
        title: `${member.name} 未填日报`,
        description: "本周仍有工作日未提交日报",
        href: "/analytics",
        level: "warning",
      });
    }

    const pendingCount = await getPendingReviewCount();
    if (pendingCount > 0) {
      todos.push({
        id: "pending-reviews",
        type: "pending_review",
        title: `${pendingCount} 条工时待确认`,
        description: "请确认团队成员本周工时",
        href: "/team/reviews",
        level: "warning",
      });
    }

    const ledProjects = await prisma.project.findMany({
      where: {
        status: ProjectStatus.ACTIVE,
        OR: [{ leaderId: user.id }, ...(user.systemRole === SystemRole.SUPER_ADMIN ? [{}] : [])],
      },
      select: { id: true, name: true },
      take: user.systemRole === SystemRole.SUPER_ADMIN ? 50 : undefined,
    });

    for (const project of ledProjects) {
      const health = await computeProjectHealth(project.id);
      const severe = health.alerts.filter((a) => a.level !== "info");
      if (severe.length > 0) {
        todos.push({
          id: `health-${project.id}`,
          type: "work_issue",
          title: `${project.name} 需关注`,
          description: severe.map((a) => a.message).join("；"),
          href: `/projects/${project.id}`,
          level: severe.some((a) => a.level === "danger") ? "danger" : "warning",
        });
      }
    }

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const recentNotes = await prisma.projectMemberNote.findMany({
      where: {
        createdAt: { gte: sevenDaysAgo },
        project: {
          status: ProjectStatus.ACTIVE,
          ...(user.systemRole === SystemRole.LEADER ? { leaderId: user.id } : {}),
        },
      },
      include: {
        project: { select: { id: true, name: true } },
        user: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    });

    for (const note of recentNotes) {
      todos.push({
        id: `note-${note.id}`,
        type: "work_issue",
        title: `${note.user.name} 反馈困难`,
        description: `${note.project.name}：${note.content.slice(0, 60)}`,
        href: `/projects/${note.project.id}`,
        level: "info",
      });
    }
  } else {
    const today = formatDate(new Date());
    const datesToCheck: string[] = [today];
    if (REPORT_BACKFILL_DAYS > 0) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      datesToCheck.push(formatDate(yesterday));
    }

    for (const dateStr of datesToCheck) {
      const date = new Date(dateStr);
      if (!isWorkday(date, WORKDAYS)) continue;

      const { start, end } = getDayRange(dateStr);
      const existing = await prisma.dailyReport.findFirst({
        where: { userId: user.id, reportDate: { gte: start, lte: end } },
      });

      if (!existing) {
        todos.push({
          id: `self-unfilled-${dateStr}`,
          type: "unfilled_report",
          title: `${dateStr} 日报未填`,
          description: "请及时补填工作日报",
          href: `/reports/new?date=${dateStr}`,
          level: "warning",
        });
      }
    }

    const weeklySummary = await getEmployeeWeeklySummary();
    if (
      weeklySummary &&
      weeklySummary.workScheduleType === "FLEXIBLE" &&
      weeklySummary.reviewId &&
      weeklySummary.status === ReviewStatus.PENDING
    ) {
      todos.push({
        id: "weekly-summary",
        type: "weekly_summary",
        title: "本周工时汇总待确认",
        description: `本周 ${weeklySummary.totalHours}h，加班 ${weeklySummary.overtimeHours}h`,
        href: "/reports/mine",
        level: "info",
      });
    }

    const pendingMonthly = await prisma.monthlySummary.findFirst({
      where: {
        userId: user.id,
        status: ReviewStatus.CONFIRMED,
        employeeAckAt: null,
      },
      orderBy: { month: "desc" },
    });

    if (pendingMonthly) {
      todos.push({
        id: `monthly-${pendingMonthly.id}`,
        type: "monthly_summary",
        title: `${pendingMonthly.month} 月总结待查阅`,
        description: "负责人已确认，请查看月度工时总结",
        href: "/reports/mine",
        level: "info",
      });
    }
  }

  return todos;
}

export async function getLoginTodoCount(): Promise<number> {
  const todos = await getLoginTodos();
  return todos.length;
}
