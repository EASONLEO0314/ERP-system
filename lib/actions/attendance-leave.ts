"use server";

import { revalidatePath } from "next/cache";
import {
  LeaveApprovalStatus,
  LeaveRecordSource,
  LeaveType,
  PermissionLevel,
  PermissionResource,
} from "@prisma/client";
import { z } from "zod";
import { requireSessionUser } from "@/lib/auth";
import {
  getApprovedBalanceDelta,
  leaveGrantInputSchema,
  leaveUsageInputSchema,
  normalizeLeaveHours,
} from "@/lib/attendance-leave";
import { getErrorMessage, ValidationError } from "@/lib/errors";
import { hasPermission } from "@/lib/permission-service";
import { prisma } from "@/lib/prisma";
import type { ActionResult } from "@/lib/actions/users";

const overviewSchema = z.object({
  userId: z.string().optional(),
});

const usageListSchema = z.object({
  userId: z.string().optional(),
  leaveType: z.nativeEnum(LeaveType).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

async function assertCanManageAttendance() {
  const user = await requireSessionUser();
  const canManageUsers = await hasPermission(
    user,
    PermissionResource.USER,
    PermissionLevel.MANAGE,
  );

  if (!canManageUsers) {
    throw new ValidationError("无权管理假勤数据");
  }

  return user;
}

async function assertCanViewLeaveUser(targetUserId: string) {
  const user = await requireSessionUser();
  if (targetUserId === user.id) return user;

  const canManageUsers = await hasPermission(
    user,
    PermissionResource.USER,
    PermissionLevel.MANAGE,
  );
  if (!canManageUsers) {
    throw new ValidationError("无权查看该员工假勤数据");
  }

  return user;
}

function revalidateAttendancePaths() {
  revalidatePath("/team/reviews");
  revalidatePath("/reports/mine");
  revalidatePath("/users");
}

export async function getLeaveOverview(
  input?: z.infer<typeof overviewSchema>,
) {
  const parsed = overviewSchema.parse(input ?? {});
  const currentUser = await requireSessionUser();
  const targetUserId = parsed.userId ?? currentUser.id;
  await assertCanViewLeaveUser(targetUserId);

  const [balances, recentUsageRecords, recentGrantRecords] = await Promise.all([
    prisma.leaveBalance.findMany({
      where: { userId: targetUserId },
      orderBy: { leaveType: "asc" },
    }),
    prisma.leaveUsageRecord.findMany({
      where: { userId: targetUserId },
      orderBy: { startTime: "desc" },
      take: 20,
    }),
    prisma.leaveGrantRecord.findMany({
      where: { userId: targetUserId },
      orderBy: { effectiveAt: "desc" },
      take: 20,
    }),
  ]);

  return {
    balances,
    recentUsageRecords,
    recentGrantRecords,
  };
}

export async function getLeaveUsageRecords(
  input?: z.infer<typeof usageListSchema>,
) {
  const parsed = usageListSchema.parse(input ?? {});
  const currentUser = await requireSessionUser();
  const targetUserId = parsed.userId ?? currentUser.id;
  await assertCanViewLeaveUser(targetUserId);

  return prisma.leaveUsageRecord.findMany({
    where: {
      userId: targetUserId,
      leaveType: parsed.leaveType,
      ...(parsed.startDate || parsed.endDate
        ? {
            startTime: {
              ...(parsed.startDate ? { gte: new Date(parsed.startDate) } : {}),
              ...(parsed.endDate ? { lte: new Date(parsed.endDate) } : {}),
            },
          }
        : {}),
    },
    orderBy: { startTime: "desc" },
  });
}

export async function createLeaveGrantRecord(
  input: z.infer<typeof leaveGrantInputSchema>,
): Promise<ActionResult> {
  try {
    await assertCanManageAttendance();
    const parsed = leaveGrantInputSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const hours = normalizeLeaveHours(parsed.data.hours);
    await prisma.$transaction(async (tx) => {
      await tx.leaveGrantRecord.create({
        data: {
          userId: parsed.data.userId,
          leaveType: parsed.data.leaveType as LeaveType,
          hours,
          source: parsed.data.source as LeaveRecordSource,
          approvalStatus: parsed.data.approvalStatus as LeaveApprovalStatus,
          sourceRef: parsed.data.sourceRef?.trim() || null,
          note: parsed.data.note?.trim() || null,
          effectiveAt: parsed.data.effectiveAt
            ? new Date(parsed.data.effectiveAt)
            : new Date(),
        },
      });

      if (parsed.data.approvalStatus === LeaveApprovalStatus.APPROVED) {
        const delta = getApprovedBalanceDelta({
          leaveType: parsed.data.leaveType,
          hours,
          direction: "grant",
        });
        if (delta !== 0) {
          await tx.leaveBalance.upsert({
            where: {
              userId_leaveType: {
                userId: parsed.data.userId,
                leaveType: parsed.data.leaveType as LeaveType,
              },
            },
            create: {
              userId: parsed.data.userId,
              leaveType: parsed.data.leaveType as LeaveType,
              balanceHours: delta,
            },
            update: {
              balanceHours: { increment: delta },
            },
          });
        }
      }
    });

    revalidateAttendancePaths();
    return { success: true, message: "假期来源记录已创建" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function createLeaveUsageRecord(
  input: z.infer<typeof leaveUsageInputSchema>,
): Promise<ActionResult> {
  try {
    await assertCanManageAttendance();
    const parsed = leaveUsageInputSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const hours = normalizeLeaveHours(parsed.data.hours);
    await prisma.$transaction(async (tx) => {
      await tx.leaveUsageRecord.create({
        data: {
          userId: parsed.data.userId,
          leaveType: parsed.data.leaveType as LeaveType,
          startTime: new Date(parsed.data.startTime),
          endTime: new Date(parsed.data.endTime),
          hours,
          source: parsed.data.source as LeaveRecordSource,
          approvalStatus: parsed.data.approvalStatus as LeaveApprovalStatus,
          sourceRef: parsed.data.sourceRef?.trim() || null,
          note: parsed.data.note?.trim() || null,
        },
      });

      if (parsed.data.approvalStatus === LeaveApprovalStatus.APPROVED) {
        const delta = getApprovedBalanceDelta({
          leaveType: parsed.data.leaveType,
          hours,
          direction: "usage",
        });
        if (delta !== 0) {
          await tx.leaveBalance.upsert({
            where: {
              userId_leaveType: {
                userId: parsed.data.userId,
                leaveType: parsed.data.leaveType as LeaveType,
              },
            },
            create: {
              userId: parsed.data.userId,
              leaveType: parsed.data.leaveType as LeaveType,
              balanceHours: delta,
            },
            update: {
              balanceHours: { increment: delta },
            },
          });
        }
      }
    });

    revalidateAttendancePaths();
    return { success: true, message: "假期使用记录已创建" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}
