"use server";

import { revalidatePath } from "next/cache";
import { Prisma, ProjectStatus, SystemRole, UserStatus } from "@prisma/client";
import { addDays, endOfMonth, startOfMonth } from "date-fns";
import { requireSessionUser } from "@/lib/auth";
import { REPORT_BACKFILL_DAYS, REPORT_EDIT_DAYS } from "@/lib/config";
import {
  eachDayInRange,
  formatDate,
  getDayRange,
  parseDateString,
  toDateOnly,
} from "@/lib/dates";
import { getErrorMessage, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import {
  assertCanFillReportFor,
  assertCanManageUsers,
  canFillReportFor,
  type SessionUser,
  visibleProjectsForFill,
} from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import {
  assertFillableReportDate,
  getAllowedReportDateRange,
  getYesterdayDateString,
  isLateSubmission,
} from "@/lib/report-dates";
import {
  mapDbItemToInput,
  submitReportSchema,
  updateReportSchema,
  validateReportItems,
  type ReportItemInput,
} from "@/lib/report-validation";
import type { ActionResult } from "@/lib/actions/users";

export type FillableProject = {
  id: string;
  name: string;
  code: string | null;
  leader: { name: string };
  members: Array<{ id: string; name: string }>;
};

export type WorkStatusOption = {
  id: string;
  name: string;
  countHours: boolean;
};

export type ProxyFillableUser = {
  id: string;
  name: string;
};

export type MonthlyReportDay = {
  date: string;
  filled: boolean;
  totalHours: number;
  isLate: boolean;
  itemCount: number;
};

const reportInclude = {
  filledBy: { select: { id: true, name: true } },
  items: {
    include: {
      project: {
        select: {
          id: true,
          name: true,
          code: true,
          leader: { select: { name: true } },
        },
      },
      workStatus: { select: { id: true, name: true, countHours: true } },
    },
    orderBy: { id: "asc" as const },
  },
};

function mapItemToDb(item: ReportItemInput) {
  return {
    projectId: item.projectId,
    workStatusId: item.workStatusId,
    hours: item.hours,
    content: item.content.trim(),
  };
}

function canEditReportDate(date: Date) {
  if (REPORT_EDIT_DAYS === null) {
    return true;
  }

  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - REPORT_EDIT_DAYS);
  return date >= cutoff;
}

async function findUserReportForDate(userId: string, date: Date, excludeId?: string) {
  const { start, end } = getDayRange(date);

  return prisma.dailyReport.findFirst({
    where: {
      userId,
      reportDate: { gte: start, lte: end },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    include: reportInclude,
  });
}

async function getWorkStatusMap() {
  const statuses = await prisma.workStatus.findMany({
    select: { id: true, countHours: true },
  });
  return new Map(statuses.map((ws) => [ws.id, { countHours: ws.countHours }]));
}

async function assertCanManageReport(
  user: SessionUser,
  ownerId: string,
  items: ReportItemInput[],
) {
  for (const item of items) {
    await assertCanFillReportFor(user, ownerId, item.projectId);
  }
}

async function assertCanViewReportFor(user: SessionUser, ownerId: string) {
  if (ownerId === user.id) return;

  const proxyUsers = await getProxyFillableUsers();
  if (proxyUsers.some((u) => u.id === ownerId)) return;

  throw new ForbiddenError("无权查看该用户的日报");
}

function revalidateReportPaths() {
  revalidatePath("/reports/mine");
  revalidatePath("/reports/new");
  revalidatePath("/");
  revalidatePath("/analytics");
}

export async function getWorkStatuses(): Promise<WorkStatusOption[]> {
  await requireSessionUser();

  return prisma.workStatus.findMany({
    orderBy: [{ sort: "asc" }, { name: "asc" }],
    select: { id: true, name: true, countHours: true },
  });
}

export async function getProxyFillableUsers(): Promise<ProxyFillableUser[]> {
  const user = await requireSessionUser();

  if (user.systemRole === SystemRole.MEMBER) {
    return [];
  }

  if (user.systemRole === SystemRole.SUPER_ADMIN) {
    const users = await prisma.user.findMany({
      where: { status: UserStatus.ACTIVE, id: { not: user.id } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
    return users;
  }

  const ledProjects = await prisma.project.findMany({
    where: { leaderId: user.id, status: ProjectStatus.ACTIVE },
    select: {
      members: {
        include: {
          user: { select: { id: true, name: true, status: true } },
        },
      },
    },
  });

  const userMap = new Map<string, ProxyFillableUser>();
  for (const project of ledProjects) {
    for (const membership of project.members) {
      if (membership.user.status === UserStatus.ACTIVE && membership.userId !== user.id) {
        userMap.set(membership.userId, {
          id: membership.userId,
          name: membership.user.name,
        });
      }
    }
  }

  return Array.from(userMap.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export async function getFillableProjects(
  targetUserId?: string,
): Promise<FillableProject[]> {
  const user = await requireSessionUser();
  const targetId = targetUserId ?? user.id;

  if (targetId !== user.id) {
    await assertCanViewReportFor(user, targetId);
  }

  const visible = await visibleProjectsForFill(user);
  if (visible.length === 0) return [];

  const projects = await prisma.project.findMany({
    where: { id: { in: visible.map((p) => p.id) } },
    select: {
      id: true,
      name: true,
      code: true,
      leaderId: true,
      status: true,
      leader: { select: { name: true } },
      members: {
        include: {
          user: { select: { id: true, name: true, status: true } },
        },
      },
    },
    orderBy: { name: "asc" },
  });

  const result: FillableProject[] = [];

  for (const project of projects) {
    if (!(await canFillReportFor(user, targetId, project))) {
      continue;
    }

    result.push({
      id: project.id,
      name: project.name,
      code: project.code,
      leader: project.leader,
      members: project.members
        .filter((m) => m.user.status === UserStatus.ACTIVE)
        .map((m) => ({ id: m.user.id, name: m.user.name })),
    });
  }

  return result;
}

export async function getReportFormConfig() {
  await requireSessionUser();
  const range = getAllowedReportDateRange();

  return {
    minDate: range.minStr,
    maxDate: range.maxStr,
    dateLocked: REPORT_BACKFILL_DAYS === 0,
    backfillDays: REPORT_BACKFILL_DAYS,
  };
}

export async function getReportFormContext(targetUserId?: string) {
  const sessionUser = await requireSessionUser();
  const targetId = targetUserId ?? sessionUser.id;

  if (targetId !== sessionUser.id) {
    await assertCanViewReportFor(sessionUser, targetId);
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: targetId },
    select: {
      name: true,
      workScheduleType: true,
      standardDailyHours: true,
      department: { select: { name: true } },
    },
  });

  return {
    userName: dbUser?.name ?? sessionUser.name ?? "",
    departmentName: dbUser?.department?.name ?? null,
    workScheduleType: dbUser?.workScheduleType ?? "FIXED",
    standardDailyHours: dbUser?.standardDailyHours ?? 8,
  };
}

export async function getMonthlyReportSummary(
  year: number,
  month: number,
  targetUserId?: string,
): Promise<{
  year: number;
  month: number;
  days: MonthlyReportDay[];
  filledCount: number;
  totalHours: number;
}> {
  const user = await requireSessionUser();
  const ownerId = targetUserId ?? user.id;

  await assertCanViewReportFor(user, ownerId);

  const start = startOfMonth(new Date(year, month - 1, 1));
  const end = endOfMonth(start);

  const reports = await prisma.dailyReport.findMany({
    where: {
      userId: ownerId,
      reportDate: { gte: start, lte: end },
    },
    include: { items: true },
  });

  const reportByDate = new Map(reports.map((r) => [formatDate(r.reportDate), r]));

  const days = eachDayInRange(start, end).map((day) => {
    const key = formatDate(day);
    const report = reportByDate.get(key);

    if (!report) {
      return {
        date: key,
        filled: false,
        totalHours: 0,
        isLate: false,
        itemCount: 0,
      };
    }

    const totalHours = report.items.reduce((sum, item) => sum + item.hours, 0);
    return {
      date: key,
      filled: true,
      totalHours,
      isLate: isLateSubmission(report.reportDate, report.submittedAt),
      itemCount: report.items.length,
    };
  });

  const filledDays = days.filter((d) => d.filled);

  return {
    year,
    month,
    days,
    filledCount: filledDays.length,
    totalHours: filledDays.reduce((sum, d) => sum + d.totalHours, 0),
  };
}

export async function submitReport(
  input: Parameters<typeof submitReportSchema.parse>[0],
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    const parsed = submitReportSchema.safeParse(input);

    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const targetUserId = parsed.data.targetUserId ?? user.id;
    const workStatusMap = await getWorkStatusMap();
    await validateReportItems(parsed.data.items, workStatusMap);

    const reportDate = parseDateString(parsed.data.date);
    assertFillableReportDate(reportDate);

    if (!canEditReportDate(reportDate)) {
      throw new ForbiddenError("该日期的日报不可编辑");
    }

    await assertCanManageReport(user, targetUserId, parsed.data.items);

    const existing = await findUserReportForDate(targetUserId, reportDate);
    if (existing) {
      throw new ValidationError("该日期已提交过日报，请直接编辑现有记录");
    }

    const filledById = targetUserId !== user.id ? user.id : null;

    await prisma.dailyReport.create({
      data: {
        userId: targetUserId,
        filledById,
        reportDate,
        submittedAt: new Date(),
        items: {
          create: parsed.data.items.map((item) => mapItemToDb(item)),
        },
      },
    });

    revalidateReportPaths();
    return { success: true, message: "日报提交成功" };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        success: false,
        message: "该日期已提交过日报，每人每天仅可提交一次",
      };
    }
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function updateReport(
  input: Parameters<typeof updateReportSchema.parse>[0],
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    const parsed = updateReportSchema.safeParse(input);

    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const workStatusMap = await getWorkStatusMap();
    await validateReportItems(parsed.data.items, workStatusMap);

    const existing = await prisma.dailyReport.findUnique({
      where: { id: parsed.data.id },
    });

    if (!existing) {
      throw new ForbiddenError("无权编辑该日报");
    }

    await assertCanManageReport(user, existing.userId, parsed.data.items);

    if (!canEditReportDate(existing.reportDate)) {
      throw new ForbiddenError("该日期的日报不可编辑");
    }

    const nextDate = parseDateString(parsed.data.date);

    if (formatDate(nextDate) !== formatDate(existing.reportDate)) {
      assertFillableReportDate(nextDate);
    }

    if (!canEditReportDate(nextDate)) {
      throw new ForbiddenError("目标日期不可编辑");
    }

    const targetUserId = parsed.data.targetUserId ?? existing.userId;
    if (targetUserId !== existing.userId) {
      throw new ValidationError("不能更改日报归属人员");
    }

    const conflict = await findUserReportForDate(existing.userId, nextDate, parsed.data.id);
    if (conflict) {
      throw new ValidationError("该日期已有日报记录，每人每天仅可提交一次");
    }

    const filledById =
      existing.userId !== user.id
        ? user.id
        : existing.filledById;

    await prisma.$transaction(async (tx) => {
      await tx.dailyReport.update({
        where: { id: parsed.data.id },
        data: {
          reportDate: nextDate,
          filledById,
        },
      });
      await tx.dailyReportItem.deleteMany({ where: { reportId: parsed.data.id } });
      await tx.dailyReportItem.createMany({
        data: parsed.data.items.map((item) => ({
          reportId: parsed.data.id,
          ...mapItemToDb(item),
        })),
      });
    });

    revalidateReportPaths();
    return { success: true, message: "日报更新成功" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function deleteReport(id: string): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();

    const existing = await prisma.dailyReport.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!existing) {
      throw new ForbiddenError("无权删除该日报");
    }

    await assertCanManageReport(
      user,
      existing.userId,
      existing.items.map((item) => mapDbItemToInput(item)),
    );

    if (!canEditReportDate(existing.reportDate)) {
      throw new ForbiddenError("该日期的日报不可删除");
    }

    await prisma.dailyReport.delete({ where: { id } });

    revalidateReportPaths();
    return { success: true, message: "日报已删除" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function adminDeleteReportItem(itemId: string): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    await assertCanManageUsers(user);

    const item = await prisma.dailyReportItem.findUnique({
      where: { id: itemId },
      include: { report: { select: { id: true } } },
    });

    if (!item) {
      throw new NotFoundError("日报明细不存在");
    }

    const reportId = item.report.id;
    await prisma.dailyReportItem.delete({ where: { id: itemId } });

    const remaining = await prisma.dailyReportItem.count({ where: { reportId } });
    if (remaining === 0) {
      await prisma.dailyReport.delete({ where: { id: reportId } });
    }

    revalidateReportPaths();
    return { success: true, message: "日报明细已删除" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function adminDeleteReport(reportId: string): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    await assertCanManageUsers(user);

    const existing = await prisma.dailyReport.findUnique({ where: { id: reportId } });
    if (!existing) {
      throw new NotFoundError("日报不存在");
    }

    await prisma.dailyReport.delete({ where: { id: reportId } });

    revalidateReportPaths();
    return { success: true, message: "日报已删除" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function getMyReports() {
  const user = await requireSessionUser();

  return prisma.dailyReport.findMany({
    where: { userId: user.id },
    include: reportInclude,
    orderBy: [{ reportDate: "desc" }, { submittedAt: "desc" }],
  });
}

export async function getMyReport(id: string) {
  const user = await requireSessionUser();

  const report = await prisma.dailyReport.findUnique({
    where: { id },
    include: reportInclude,
  });

  if (!report || report.userId !== user.id) {
    throw new ForbiddenError("无权查看该日报");
  }

  return report;
}

export async function getReportByDate(date: string, targetUserId?: string) {
  const user = await requireSessionUser();
  const targetId = targetUserId ?? user.id;

  await assertCanViewReportFor(user, targetId);
  return findUserReportForDate(targetId, parseDateString(date));
}

/** @deprecated use getReportByDate */
export async function getMyReportByDate(date: string, targetUserId?: string) {
  return getReportByDate(date, targetUserId);
}

export async function getYesterdayReportDraft(targetUserId?: string) {
  const user = await requireSessionUser();
  const targetId = targetUserId ?? user.id;

  await assertCanViewReportFor(user, targetId);

  const yesterday = addDays(toDateOnly(new Date()), -1);
  const report = await findUserReportForDate(targetId, yesterday);

  if (!report) {
    return null;
  }

  return {
    date: getYesterdayDateString(),
    items: report.items.map((item) => mapDbItemToInput(item)),
  };
}

export async function getTodayReportCount(targetUserId?: string) {
  const user = await requireSessionUser();
  const targetId = targetUserId ?? user.id;

  await assertCanViewReportFor(user, targetId);
  const report = await findUserReportForDate(targetId, new Date());
  return report ? 1 : 0;
}

/** @deprecated use submitReport */
export async function createReport() {
  throw new Error("createReport is deprecated, use submitReport");
}
