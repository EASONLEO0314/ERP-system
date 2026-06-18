"use server";

import { revalidatePath } from "next/cache";
import { ReviewStatus, SystemRole, UserStatus, WorkScheduleType } from "@prisma/client";
import { z } from "zod";
import { requireSessionUser } from "@/lib/auth";
import {
  eachDayInRange,
  formatDate,
  getMonthKey,
  getWeekRange,
  getWeekStartForDate,
  parseDateString,
} from "@/lib/dates";
import { WORKDAYS } from "@/lib/config";
import { getErrorMessage, ValidationError } from "@/lib/errors";
import {
  calcOvertimeHours,
  countWorkdaysInRange,
  getExpectedWeeklyHours,
  getUserWeeklyCountableHours,
} from "@/lib/hours-utils";
import { getTeamUserIds, type SessionUser } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { calculatePayrollForWeek } from "@/lib/payroll-calculation-service";

export type WeeklyReviewRow = {
  id: string;
  userId: string;
  userName: string;
  departmentName: string | null;
  workScheduleType: WorkScheduleType;
  weekStart: string;
  totalHours: number;
  expectedHours: number;
  overtimeHours: number;
  status: ReviewStatus;
  leaderNote: string | null;
  employeeNote: string | null;
};

export type MonthlySummaryRow = {
  id: string;
  userId: string;
  userName: string;
  departmentName: string | null;
  month: string;
  totalHours: number;
  overtimeHours: number;
  workDays: number;
  status: ReviewStatus;
  leaderNote: string | null;
  employeeAckAt: Date | null;
  leaderConfirmAt: Date | null;
};

export type EmployeeWeeklySummary = {
  userId: string;
  weekStart: string;
  weekEnd: string;
  totalHours: number;
  expectedHours: number;
  overtimeHours: number;
  workScheduleType: WorkScheduleType;
  status: ReviewStatus | null;
  reviewId: string | null;
  leaderNote: string | null;
  filledWorkdays: number;
  totalWorkdays: number;
  // 鏂板钖祫缁熻瀛楁
  salaryHours: number;  // 璁¤柂灏忔椂
  salaryDays: number;   // 璁¤柂澶╂暟
  workHours: number;    // 椤圭洰宸ユ椂
  annualLeaveHours: number; // 骞村亣灏忔椂
  sickLeaveHours: number;   // 鐥呭亣灏忔椂
  personalLeaveHours: number; // 浜嬪亣灏忔椂
  compTimeHours: number;

  standardDailyHours: number;
  ruleEffectiveFrom: string | null;
  ruleEffectiveTo: string | null;
  nonPayableAnnualLeaveHours: number;
  nonPayableCompTimeHours: number;
  nonPayableLeaveReasons: string[];
};

const reviewActionSchema = z.object({
  reviewId: z.string(),
  status: z.nativeEnum(ReviewStatus),
  leaderNote: z.string().optional(),
  overtimeHours: z.number().optional(),
});

const employeeAckSchema = z.object({
  reviewId: z.string(),
  employeeNote: z.string().optional(),
});

const monthlyActionSchema = z.object({
  summaryId: z.string(),
  status: z.nativeEnum(ReviewStatus),
  leaderNote: z.string().optional(),
});

export type SalarySummary = {
  workHours: number;
  annualLeaveHours: number;
  sickLeaveHours: number;
  personalLeaveHours: number;
  compTimeHours: number;
  workPayPercentage: number;
  annualLeavePayPercentage: number;
  sickLeavePayPercentage: number;
  personalLeavePayPercentage: number;
  compTimePayPercentage: number;
  salaryHours: number;
  salaryDays: number;
  standardDailyHours: number;
}

async function getReviewableUserIds(user: SessionUser): Promise<string[]> {
  if (user.systemRole === SystemRole.SUPER_ADMIN) {
    const users = await prisma.user.findMany({
      where: {
        status: UserStatus.ACTIVE,
        systemRole: { in: [SystemRole.MEMBER, SystemRole.SALES] },
      },
      select: { id: true },
    });
    return users.map((u) => u.id);
  }
  return getTeamUserIds(user);
}

async function ensureWeeklyReview(
  userId: string,
  reviewerId: string,
  weekStart: Date,
  weekEnd: Date,
) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      workScheduleType: true,
      standardDailyHours: true,
    },
  });

  const totalHours = await getUserWeeklyCountableHours(userId, weekStart, weekEnd);
  const expectedHours = getExpectedWeeklyHours(
    user.workScheduleType,
    user.standardDailyHours,
    weekStart,
    weekEnd,
  );
  const overtimeHours = calcOvertimeHours(totalHours, expectedHours);

  return prisma.weeklyHoursReview.upsert({
    where: {
      userId_weekStart: { userId, weekStart },
    },
    create: {
      userId,
      reviewerId,
      weekStart,
      totalHours,
      expectedHours,
      overtimeHours,
    },
    update: {
      totalHours,
      expectedHours,
      overtimeHours,
    },
  });
}

export async function syncWeeklyReviewsForWeek(weekStartStr?: string) {
  const user = await requireSessionUser();
  const weekStart = weekStartStr
    ? getWeekStartForDate(parseDateString(weekStartStr))
    : getWeekRange().start;
  const weekEnd = getWeekRange(weekStart).end;
  const userIds = await getReviewableUserIds(user);

  for (const memberId of userIds) {
    await ensureWeeklyReview(memberId, user.id, weekStart, weekEnd);
  }
}

export async function getWeeklyReviews(weekStartStr?: string): Promise<WeeklyReviewRow[]> {
  const user = await requireSessionUser();
  const weekStart = weekStartStr
    ? getWeekStartForDate(parseDateString(weekStartStr))
    : getWeekRange().start;
  const userIds = await getReviewableUserIds(user);

  if (userIds.length === 0) return [];

  await syncWeeklyReviewsForWeek(formatDate(weekStart));

  const reviews = await prisma.weeklyHoursReview.findMany({
    where: { userId: { in: userIds }, weekStart },
    include: {
      user: {
        select: {
          name: true,
          workScheduleType: true,
          department: { select: { name: true } },
        },
      },
    },
    orderBy: { user: { name: "asc" } },
  });

  return reviews.map((review) => ({
    id: review.id,
    userId: review.userId,
    userName: review.user.name,
    departmentName: review.user.department?.name ?? null,
    workScheduleType: review.user.workScheduleType,
    weekStart: formatDate(review.weekStart),
    totalHours: review.totalHours,
    expectedHours: review.expectedHours,
    overtimeHours: review.overtimeHours,
    status: review.status,
    leaderNote: review.leaderNote,
    employeeNote: review.employeeNote,
  }));
}

export async function updateWeeklyReview(
  input: z.infer<typeof reviewActionSchema>,
): Promise<{ success: boolean; message: string }> {
  try {
    const user = await requireSessionUser();
    const parsed = reviewActionSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "杈撳叆鏃犳晥");
    }

    const review = await prisma.weeklyHoursReview.findUniqueOrThrow({
      where: { id: parsed.data.reviewId },
    });
    const allowedIds = await getReviewableUserIds(user);
    if (!allowedIds.includes(review.userId)) {
      throw new ValidationError("无权确认该成员工时");
    }

    await prisma.weeklyHoursReview.update({
      where: { id: review.id },
      data: {
        status: parsed.data.status,
        leaderNote: parsed.data.leaderNote?.trim() || null,
        overtimeHours:
          parsed.data.overtimeHours !== undefined
            ? parsed.data.overtimeHours
            : review.overtimeHours,
        reviewerId: user.id,
        confirmedAt: new Date(),
      },
    });

    revalidatePath("/team/reviews");
    return { success: true, message: "工时已更新" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

async function saveWeeklySalarySnapshot(userId: string, weekStart: Date, weekEnd: Date) {
  const salary = await calculatePayrollForWeek(userId, weekStart, weekEnd);
  const actor = await requireSessionUser();
  const period = `week:${formatDate(weekStart)}`;
  const now = new Date();
  const salaryDetails = {
    salaryHours: salary.salaryHours,
    salaryDays: salary.salaryDays,
    standardDailyHours: salary.standardDailyHours,
    sickLeaveHours: salary.sickLeaveHours,
    workPayPercentage: salary.workPayPercentage,
    annualLeavePayPercentage: salary.annualLeavePayPercentage,
    sickLeavePayPercentage: salary.sickLeavePayPercentage,
    personalLeavePayPercentage: salary.personalLeavePayPercentage,
    compTimePayPercentage: salary.compTimePayPercentage,
    nonPayableAnnualLeaveHours: salary.nonPayableAnnualLeaveHours,
    nonPayableCompTimeHours: salary.nonPayableCompTimeHours,
    nonPayableLeaveReasons: salary.nonPayableLeaveReasons,
    employeePayRule: salary.employeePayRule,
    calculatedAt: salary.calculatedAt,
  };
  const existing = await prisma.salaryRecordSnapshot.findFirst({
    where: { userId, period },
    select: { id: true },
  });
  const data = {
    userId,
    period,
    totalHours: salary.workHours,
    annualLeaveHours: salary.annualLeaveHours,
    compTimeHours: salary.compTimeHours,
    personalLeaveHours: salary.personalLeaveHours,
    overtimeHours: salary.overtimeHours,
    salaryDetails,
    ruleSnapshot: salary.ruleSnapshot,
    calculatedAt: now,
    calculatedBy: actor.id,
    confirmedAt: now,
    confirmedBy: actor.id,
  };

  if (existing) {
    await prisma.salaryRecordSnapshot.update({ where: { id: existing.id }, data });
    return;
  }

  await prisma.salaryRecordSnapshot.create({ data });
}

export async function acknowledgeWeeklyReview(
  input: z.infer<typeof employeeAckSchema>,
): Promise<{ success: boolean; message: string }> {
  try {
    const user = await requireSessionUser();
    const parsed = employeeAckSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "杈撳叆鏃犳晥");
    }

    const review = await prisma.weeklyHoursReview.findUniqueOrThrow({
      where: { id: parsed.data.reviewId },
    });
    if (review.userId !== user.id) {
      throw new ValidationError("只能确认自己的周汇总");
    }

    await saveWeeklySalarySnapshot(user.id, review.weekStart, getWeekRange(review.weekStart).end);

    await prisma.weeklyHoursReview.update({
      where: { id: review.id },
      data: {
        employeeNote: parsed.data.employeeNote?.trim() || null,
        status:
          review.status === ReviewStatus.PENDING ? ReviewStatus.CONFIRMED : review.status,
      },
    });

    return { success: true, message: "已确认本周工时汇总" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function getEmployeeWeeklySummary(
  weekStartStr?: string,
): Promise<EmployeeWeeklySummary | null> {
  const user = await requireSessionUser();
  const weekStart = weekStartStr
    ? getWeekStartForDate(parseDateString(weekStartStr))
    : getWeekRange().start;
  const { end: weekEnd } = getWeekRange(weekStart);

  const dbUser = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: {
      workScheduleType: true,
      standardDailyHours: true,
      department: { select: { leaderId: true } },
    },
  });

  const reviewerId = dbUser.department?.leaderId ?? user.id;
  await ensureWeeklyReview(user.id, reviewerId, weekStart, weekEnd);

  const totalHours = await getUserWeeklyCountableHours(user.id, weekStart, weekEnd);
  const expectedHours = getExpectedWeeklyHours(
    dbUser.workScheduleType,
    dbUser.standardDailyHours,
    weekStart,
    weekEnd,
  );
  const overtimeHours = calcOvertimeHours(totalHours, expectedHours);

  const workdays = eachDayInRange(weekStart, weekEnd).filter((day) =>
    WORKDAYS.includes(day.getDay() as (typeof WORKDAYS)[number]),
  );
  const reports = await prisma.dailyReport.findMany({
    where: {
      userId: user.id,
      reportDate: { gte: weekStart, lte: weekEnd },
    },
    select: { reportDate: true },
  });
  const filledWorkdays = reports.filter((report) =>
    workdays.some((day) => formatDate(day) === formatDate(report.reportDate)),
  ).length;

  const review = await prisma.weeklyHoursReview.findUnique({
    where: {
      userId_weekStart: { userId: user.id, weekStart },
    },
  });

  // 璁＄畻钖祫缁熻
  const salarySummary = await calculatePayrollForWeek(user.id, weekStart, weekEnd);

  return {
    userId: user.id,
    weekStart: formatDate(weekStart),
    weekEnd: formatDate(weekEnd),
    totalHours,
    expectedHours,
    overtimeHours,
    workScheduleType: dbUser.workScheduleType,
    status: review?.status ?? null,
    reviewId: review?.id ?? null,
    leaderNote: review?.leaderNote ?? null,
    filledWorkdays,
    totalWorkdays: workdays.length,
    // 鏂板钖祫缁熻瀛楁
    salaryHours: salarySummary.salaryHours,
    salaryDays: salarySummary.salaryDays,
    workHours: salarySummary.workHours,
    annualLeaveHours: salarySummary.annualLeaveHours,
    sickLeaveHours: salarySummary.sickLeaveHours,
    personalLeaveHours: salarySummary.personalLeaveHours,
    compTimeHours: salarySummary.compTimeHours,
    standardDailyHours: salarySummary.standardDailyHours,
    ruleEffectiveFrom: salarySummary.ruleEffectiveFrom,
    ruleEffectiveTo: salarySummary.ruleEffectiveTo,
    nonPayableAnnualLeaveHours: salarySummary.nonPayableAnnualLeaveHours,
    nonPayableCompTimeHours: salarySummary.nonPayableCompTimeHours,
    nonPayableLeaveReasons: salarySummary.nonPayableLeaveReasons,
  };
}

async function ensureMonthlySummaries(month: string) {
  const user = await requireSessionUser();
  const [year, monthNum] = month.split("-").map(Number);
  const start = new Date(year, monthNum - 1, 1);
  const end = new Date(year, monthNum, 0);
  const userIds = await getReviewableUserIds(user);

  for (const memberId of userIds) {
    const totalHours = await getUserWeeklyCountableHours(memberId, start, end);
    const member = await prisma.user.findUniqueOrThrow({
      where: { id: memberId },
      select: { workScheduleType: true, standardDailyHours: true },
    });
    const expectedHours = getExpectedWeeklyHours(
      member.workScheduleType,
      member.standardDailyHours,
      start,
      end,
    );
    const workDays = countWorkdaysInRange(start, end);

    await prisma.monthlySummary.upsert({
      where: { userId_month: { userId: memberId, month } },
      create: {
        userId: memberId,
        month,
        totalHours,
        overtimeHours: calcOvertimeHours(totalHours, expectedHours),
        workDays,
      },
      update: {
        totalHours,
        overtimeHours: calcOvertimeHours(totalHours, expectedHours),
        workDays,
      },
    });
  }
}

export async function getMonthlySummaries(month?: string): Promise<MonthlySummaryRow[]> {
  const user = await requireSessionUser();
  const monthKey = month ?? getMonthKey();
  const userIds = await getReviewableUserIds(user);
  if (userIds.length === 0) return [];

  await ensureMonthlySummaries(monthKey);

  const summaries = await prisma.monthlySummary.findMany({
    where: { userId: { in: userIds }, month: monthKey },
    include: {
      user: {
        select: {
          name: true,
          department: { select: { name: true } },
        },
      },
    },
    orderBy: { user: { name: "asc" } },
  });

  return summaries.map((summary) => ({
    id: summary.id,
    userId: summary.userId,
    userName: summary.user.name,
    departmentName: summary.user.department?.name ?? null,
    month: summary.month,
    totalHours: summary.totalHours,
    overtimeHours: summary.overtimeHours,
    workDays: summary.workDays,
    status: summary.status,
    leaderNote: summary.leaderNote,
    employeeAckAt: summary.employeeAckAt,
    leaderConfirmAt: summary.leaderConfirmAt,
  }));
}

export async function updateMonthlySummary(
  input: z.infer<typeof monthlyActionSchema>,
): Promise<{ success: boolean; message: string }> {
  try {
    const user = await requireSessionUser();
    const parsed = monthlyActionSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "杈撳叆鏃犳晥");
    }

    const summary = await prisma.monthlySummary.findUniqueOrThrow({
      where: { id: parsed.data.summaryId },
    });
    const allowedIds = await getReviewableUserIds(user);
    if (!allowedIds.includes(summary.userId)) {
      throw new ValidationError("鏃犳潈纭璇ユ垚鍛樻湀鎬荤粨");
    }

    await prisma.monthlySummary.update({
      where: { id: summary.id },
      data: {
        status: parsed.data.status,
        leaderNote: parsed.data.leaderNote?.trim() || null,
        leaderConfirmAt: new Date(),
      },
    });
    return { success: true, message: "月总结已更新" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function getMyMonthlySummaries(): Promise<MonthlySummaryRow[]> {
  const user = await requireSessionUser();
  const summaries = await prisma.monthlySummary.findMany({
    where: { userId: user.id },
    include: {
      user: {
        select: {
          name: true,
          department: { select: { name: true } },
        },
      },
    },
    orderBy: { month: "desc" },
    take: 6,
  });

  return summaries.map((summary) => ({
    id: summary.id,
    userId: summary.userId,
    userName: summary.user.name,
    departmentName: summary.user.department?.name ?? null,
    month: summary.month,
    totalHours: summary.totalHours,
    overtimeHours: summary.overtimeHours,
    workDays: summary.workDays,
    status: summary.status,
    leaderNote: summary.leaderNote,
    employeeAckAt: summary.employeeAckAt,
    leaderConfirmAt: summary.leaderConfirmAt,
  }));
}

export async function acknowledgeMonthlySummary(
  summaryId: string,
): Promise<{ success: boolean; message: string }> {
  try {
    const user = await requireSessionUser();
    const summary = await prisma.monthlySummary.findUniqueOrThrow({
      where: { id: summaryId },
    });
    if (summary.userId !== user.id) {
      throw new ValidationError("鍙兘纭鑷繁鐨勬湀鎬荤粨");
    }

    await prisma.monthlySummary.update({
      where: { id: summary.id },
      data: { employeeAckAt: new Date() },
    });

    revalidatePath("/reports/mine");
    return { success: true, message: "已确认月总结" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function getPendingReviewCount(): Promise<number> {
  const user = await requireSessionUser();
  const userIds = await getReviewableUserIds(user);
  if (userIds.length === 0) return 0;

  const weekStart = getWeekRange().start;
  await syncWeeklyReviewsForWeek(formatDate(weekStart));

  return prisma.weeklyHoursReview.count({
    where: {
      userId: { in: userIds },
      weekStart,
      status: ReviewStatus.PENDING,
    },
  });
}
