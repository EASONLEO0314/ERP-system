"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import {
  LeaveApprovalStatus,
  LeaveRecordSource,
  LeaveType,
  PermissionLevel,
  PermissionResource,
  UserStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/auth";
import { getErrorMessage, ValidationError } from "@/lib/errors";
import { hasPermission } from "@/lib/permission-service";
import { annualLeaveRuleSchema } from "@/lib/dto/annual-leave-rules.dto";
import {
  calculateAnnualLeaveDaysFromRules,
  splitPaidLeaveHours,
} from "@/lib/leave-balance-rules";

export type ActionResult<T = void> = {
  success: boolean;
  message: string;
  data?: T;
};

type AnnualLeaveRuleConfig = {
  yearsOfServiceMin: number;
  yearsOfServiceMax: number | null;
  annualLeaveDays: number;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  enabled: boolean;
};

async function assertCanManageLeaveRules() {
  const user = await requireSessionUser();
  const canManageUsers = await hasPermission(
    user,
    PermissionResource.USER,
    PermissionLevel.MANAGE,
  );

  if (!canManageUsers) {
    throw new ValidationError("No permission to manage leave rules");
  }

  return user;
}

async function assertCanViewLeaveRules() {
  const user = await requireSessionUser();
  const canReadUsers = await hasPermission(
    user,
    PermissionResource.USER,
    PermissionLevel.READ,
  );
  const canManageUsers = await hasPermission(
    user,
    PermissionResource.USER,
    PermissionLevel.MANAGE,
  );

  if (!canReadUsers && !canManageUsers) {
    throw new ValidationError("No permission to view leave rules");
  }
}

function parseOptionalDate(value?: string | null) {
  return value ? new Date(value) : null;
}

function calculateTotalWorkYears(
  previousWorkYears: number,
  joinedCompanyAt: Date | null,
  calculateDate: Date = new Date(),
): number {
  if (!joinedCompanyAt) {
    return Math.floor(previousWorkYears);
  }

  const diffMs = calculateDate.getTime() - joinedCompanyAt.getTime();
  const diffYears = diffMs / (1000 * 60 * 60 * 24 * 365.25);
  return Math.floor(previousWorkYears + diffYears);
}

function getAnnualLeaveDaysForYears(
  totalWorkYears: number,
  annualLeaveRules: AnnualLeaveRuleConfig[],
  effectiveDate = new Date(),
): number {
  return calculateAnnualLeaveDaysFromRules(totalWorkYears, annualLeaveRules, effectiveDate);
}

async function setTrackedLeaveBalance(input: {
  userId: string;
  leaveType: LeaveType;
  targetBalanceHours: number;
  source: LeaveRecordSource;
  note: string;
}) {
  const existing = await prisma.leaveBalance.findUnique({
    where: {
      userId_leaveType: {
        userId: input.userId,
        leaveType: input.leaveType,
      },
    },
  });
  const currentBalance = existing?.balanceHours ?? 0;
  const delta = Number((input.targetBalanceHours - currentBalance).toFixed(1));

  if (delta !== 0) {
    await prisma.leaveGrantRecord.create({
      data: {
        userId: input.userId,
        leaveType: input.leaveType,
        hours: delta,
        source: input.source,
        approvalStatus: LeaveApprovalStatus.APPROVED,
        note: input.note,
      },
    });
  }

  await prisma.leaveBalance.upsert({
    where: {
      userId_leaveType: {
        userId: input.userId,
        leaveType: input.leaveType,
      },
    },
    create: {
      userId: input.userId,
      leaveType: input.leaveType,
      balanceHours: input.targetBalanceHours,
    },
    update: {
      balanceHours: input.targetBalanceHours,
    },
  });
}

export async function createOrUpdateAnnualLeaveRule(
  input: z.infer<typeof annualLeaveRuleSchema>,
): Promise<ActionResult> {
  try {
    await assertCanManageLeaveRules();
    const parsed = annualLeaveRuleSchema.parse(input);
    const data = {
      name: parsed.name,
      yearsOfServiceMin: parsed.yearsOfServiceMin,
      yearsOfServiceMax: parsed.yearsOfServiceMax ?? null,
      annualLeaveDays: parsed.annualLeaveDays,
      effectiveFrom: new Date(parsed.effectiveFrom),
      effectiveTo: parseOptionalDate(parsed.effectiveTo),
      enabled: parsed.enabled,
      remark: parsed.remark?.trim() || null,
    };

    if (parsed.id) {
      await prisma.annualLeaveRuleConfig.update({
        where: { id: parsed.id },
        data,
      });
    } else {
      await prisma.annualLeaveRuleConfig.create({ data });
    }

    revalidatePath("/settings/annual-leave-rules");
    return { success: true, message: "Annual leave rule saved" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function deleteAnnualLeaveRule(id: string): Promise<ActionResult> {
  try {
    await assertCanManageLeaveRules();
    await prisma.annualLeaveRuleConfig.update({
      where: { id },
      data: { enabled: false },
    });

    revalidatePath("/settings/annual-leave-rules");
    return { success: true, message: "Annual leave rule disabled" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function getAnnualLeaveRules(filters?: {
  effectiveDate?: string;
}): Promise<ActionResult<Array<{
  id: string;
  name: string;
  yearsOfServiceMin: number;
  yearsOfServiceMax: number | null;
  annualLeaveDays: number;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  enabled: boolean;
  remark: string | null;
  createdAt: Date;
  updatedAt: Date;
}>>> {
  try {
    await assertCanViewLeaveRules();
    const effectiveDate = filters?.effectiveDate ? new Date(filters.effectiveDate) : null;
    const rules = await prisma.annualLeaveRuleConfig.findMany({
      where: effectiveDate
        ? {
            enabled: true,
            effectiveFrom: { lte: effectiveDate },
            OR: [{ effectiveTo: null }, { effectiveTo: { gte: effectiveDate } }],
          }
        : undefined,
      orderBy: [
        { enabled: "desc" },
        { yearsOfServiceMin: "asc" },
        { effectiveFrom: "desc" },
      ],
    });

    return { success: true, message: "Annual leave rules loaded", data: rules };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function refreshAnnualLeaveQuotas(): Promise<ActionResult> {
  try {
    await assertCanManageLeaveRules();
    const effectiveDate = new Date();
    const [rules, users] = await Promise.all([
      prisma.annualLeaveRuleConfig.findMany({
        where: {
          enabled: true,
          effectiveFrom: { lte: effectiveDate },
          OR: [{ effectiveTo: null }, { effectiveTo: { gte: effectiveDate } }],
        },
      }),
      prisma.user.findMany({
        where: { status: UserStatus.ACTIVE },
      }),
    ]);

    for (const dbUser of users) {
      const totalWorkYears = calculateTotalWorkYears(
        dbUser.previousWorkYears ?? 0,
        dbUser.joinedCompanyAt,
        effectiveDate,
      );
      const annualLeaveDays = getAnnualLeaveDaysForYears(totalWorkYears, rules, effectiveDate);
      const targetBalanceHours = annualLeaveDays * (dbUser.standardDailyHours || 8);

      await prisma.$transaction(async (tx) => {
        const existing = await tx.leaveBalance.findUnique({
          where: {
            userId_leaveType: {
              userId: dbUser.id,
              leaveType: LeaveType.ANNUAL_LEAVE,
            },
          },
        });
        const delta = Number((targetBalanceHours - (existing?.balanceHours ?? 0)).toFixed(1));
        if (delta !== 0) {
          await tx.leaveGrantRecord.create({
            data: {
              userId: dbUser.id,
              leaveType: LeaveType.ANNUAL_LEAVE,
              hours: delta,
              source: LeaveRecordSource.SYSTEM_GENERATED,
              approvalStatus: LeaveApprovalStatus.APPROVED,
              note: `Annual leave quota refresh for ${effectiveDate.getFullYear()}`,
            },
          });
        }
        await tx.leaveBalance.upsert({
          where: {
            userId_leaveType: {
              userId: dbUser.id,
              leaveType: LeaveType.ANNUAL_LEAVE,
            },
          },
          create: {
            userId: dbUser.id,
            leaveType: LeaveType.ANNUAL_LEAVE,
            balanceHours: targetBalanceHours,
          },
          update: { balanceHours: targetBalanceHours },
        });
        await tx.user.update({
          where: { id: dbUser.id },
          data: {
            currentTotalWorkYears: totalWorkYears,
            annualLeaveQuota: annualLeaveDays,
            annualLeaveBalance: targetBalanceHours,
          },
        });
      });
    }

    revalidatePath("/users");
    revalidatePath("/hr/annual-leave-management");
    return { success: true, message: `Annual leave refreshed for ${users.length} users` };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function updateAnnualLeaveForUser(userId: string): Promise<ActionResult> {
  try {
    await assertCanManageLeaveRules();
    const effectiveDate = new Date();
    const dbUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!dbUser) {
      throw new ValidationError("User not found");
    }

    const rules = await prisma.annualLeaveRuleConfig.findMany({
      where: {
        enabled: true,
        effectiveFrom: { lte: effectiveDate },
        OR: [{ effectiveTo: null }, { effectiveTo: { gte: effectiveDate } }],
      },
    });
    const totalWorkYears = calculateTotalWorkYears(
      dbUser.previousWorkYears ?? 0,
      dbUser.joinedCompanyAt,
      effectiveDate,
    );
    const annualLeaveDays = getAnnualLeaveDaysForYears(totalWorkYears, rules, effectiveDate);
    const targetBalanceHours = annualLeaveDays * (dbUser.standardDailyHours || 8);

    await setTrackedLeaveBalance({
      userId,
      leaveType: LeaveType.ANNUAL_LEAVE,
      targetBalanceHours,
      source: LeaveRecordSource.SYSTEM_GENERATED,
      note: `Annual leave recalculated at ${effectiveDate.toISOString()}`,
    });
    await prisma.user.update({
      where: { id: userId },
      data: {
        currentTotalWorkYears: totalWorkYears,
        annualLeaveQuota: annualLeaveDays,
        annualLeaveBalance: targetBalanceHours,
      },
    });

    revalidatePath("/users");
    revalidatePath("/hr/annual-leave-management");
    return { success: true, message: "Annual leave updated" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function adjustTrackedLeaveBalance(input: {
  userId: string;
  leaveType: LeaveType;
  targetBalanceHours: number;
  note?: string | null;
}): Promise<ActionResult> {
  try {
    await assertCanManageLeaveRules();
    const parsed = z
      .object({
        userId: z.string().min(1),
        leaveType: z.union([
          z.literal(LeaveType.ANNUAL_LEAVE),
          z.literal(LeaveType.COMPENSATORY_TIME),
        ]),
        targetBalanceHours: z.number().min(0),
        note: z.string().optional().nullable(),
      })
      .parse(input);

    await setTrackedLeaveBalance({
      userId: parsed.userId,
      leaveType: parsed.leaveType,
      targetBalanceHours: splitPaidLeaveHours(parsed.targetBalanceHours, parsed.targetBalanceHours)
        .paidHours,
      source: LeaveRecordSource.MANUAL,
      note: parsed.note?.trim() || "Manual leave balance adjustment",
    });

    const userUpdate =
      parsed.leaveType === LeaveType.ANNUAL_LEAVE
        ? { annualLeaveBalance: parsed.targetBalanceHours }
        : { compTimeBalance: parsed.targetBalanceHours };
    await prisma.user.update({
      where: { id: parsed.userId },
      data: userUpdate,
    });

    revalidatePath("/hr/annual-leave-management");
    revalidatePath("/users");
    return { success: true, message: "Leave balance adjusted" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}
