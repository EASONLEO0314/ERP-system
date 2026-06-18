"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { LeaveType, PermissionLevel, PermissionResource } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/auth";
import { getErrorMessage, ValidationError } from "@/lib/errors";
import { hasPermission } from "@/lib/permission-service";
import { sickLeaveRuleSchema } from "@/lib/dto/sick-leave-rules.dto";
import { calculateSickLeavePayPercentageFromSegments } from "@/lib/leave-balance-rules";
import { ActionResult } from "./salary-rules";

type SickLeavePayBracket = {
  from: number;
  to: number | null;
  percentage: number;
};

async function assertCanManageSickLeaveRules() {
  const user = await requireSessionUser();
  const canManageUsers = await hasPermission(
    user,
    PermissionResource.USER,
    PermissionLevel.MANAGE,
  );

  if (!canManageUsers) {
    throw new ValidationError("No permission to manage sick leave rules");
  }

  return user;
}

async function assertCanViewSickLeaveRules() {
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
    throw new ValidationError("No permission to view sick leave rules");
  }
}

function validateBrackets(brackets: SickLeavePayBracket[]) {
  const sorted = [...brackets].sort((a, b) => a.from - b.from);
  for (let index = 0; index < sorted.length; index += 1) {
    const current = sorted[index];
    if (current.to !== null && current.to < current.from) {
      throw new ValidationError("Sick leave segment end day must be after start day");
    }
    const next = sorted[index + 1];
    if (next && current.to === null) {
      throw new ValidationError("Only the last sick leave segment can have no end day");
    }
    if (next && current.to !== null && current.to >= next.from) {
      throw new ValidationError("Sick leave segments cannot overlap");
    }
  }

  return sorted;
}

async function getSickLeaveRecordsForYear(userId: string, year: number, before: Date) {
  return prisma.leaveUsageRecord.findMany({
    where: {
      userId,
      leaveType: LeaveType.SICK_LEAVE,
      approvalStatus: "APPROVED",
      startTime: {
        gte: new Date(year, 0, 1),
        lt: before,
      },
    },
    orderBy: { startTime: "asc" },
  });
}

async function getEffectiveSickLeaveTemplate(date: Date) {
  return prisma.sickLeaveRuleTemplate.findFirst({
    where: {
      enabled: true,
      effectiveFrom: { lte: date },
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: date } }],
    },
    include: {
      segments: {
        orderBy: [{ sort: "asc" }, { startDay: "asc" }],
      },
    },
    orderBy: { effectiveFrom: "desc" },
  });
}

export async function calculateSickLeavePayPercentage(
  userId: string,
  currentLeaveStartDate: Date,
  currentLeaveEndDate: Date,
): Promise<number> {
  const template = await getEffectiveSickLeaveTemplate(currentLeaveStartDate);
  if (!template) return 0;

  const records = await getSickLeaveRecordsForYear(
    userId,
    currentLeaveStartDate.getFullYear(),
    currentLeaveStartDate,
  );
  const previousSickLeaveHours = records.reduce((total, record) => total + record.hours, 0);
  const currentSickLeaveHours =
    (currentLeaveEndDate.getTime() - currentLeaveStartDate.getTime()) / (1000 * 60 * 60);

  return calculateSickLeavePayPercentageFromSegments({
    previousSickLeaveDays: previousSickLeaveHours / 8,
    currentSickLeaveHours,
    standardDailyHours: 8,
    segments: template.segments.map((segment) => ({
      startDay: segment.startDay,
      endDay: segment.endDay,
      payPercentage: segment.payPercentage,
    })),
  });
}

export async function createOrUpdateSickLeaveRule(
  input: z.infer<typeof sickLeaveRuleSchema>,
): Promise<ActionResult> {
  try {
    const user = await assertCanManageSickLeaveRules();
    const parsed = sickLeaveRuleSchema.parse(input);
    const brackets = validateBrackets(
      parsed.brackets.map((bracket) => ({
        from: bracket.from,
        to: bracket.to ?? null,
        percentage: bracket.percentage,
      })),
    );

    if (parsed.id) {
      await prisma.$transaction(async (tx) => {
        await tx.sickLeaveRuleTemplate.update({
          where: { id: parsed.id },
          data: {
            name: parsed.name,
            enabled: parsed.enabled,
            effectiveFrom: new Date(parsed.effectiveFrom),
            effectiveTo: parsed.effectiveTo ? new Date(parsed.effectiveTo) : null,
            remark: parsed.remark?.trim() || null,
          },
        });
        await tx.sickLeaveRuleSegment.deleteMany({ where: { templateId: parsed.id } });
        await tx.sickLeaveRuleSegment.createMany({
          data: brackets.map((bracket, index) => ({
            templateId: parsed.id as string,
            startDay: bracket.from,
            endDay: bracket.to,
            payPercentage: bracket.percentage,
            sort: index,
          })),
        });
      });
    } else {
      await prisma.$transaction(async (tx) => {
        const template = await tx.sickLeaveRuleTemplate.create({
          data: {
            name: parsed.name,
            enabled: parsed.enabled,
            effectiveFrom: new Date(parsed.effectiveFrom),
            effectiveTo: parsed.effectiveTo ? new Date(parsed.effectiveTo) : null,
            remark: parsed.remark?.trim() || null,
            createdById: user.id,
          },
        });
        await tx.sickLeaveRuleSegment.createMany({
          data: brackets.map((bracket, index) => ({
            templateId: template.id,
            startDay: bracket.from,
            endDay: bracket.to,
            payPercentage: bracket.percentage,
            sort: index,
          })),
        });
      });
    }

    revalidatePath("/settings/sick-leave-rules");
    return { success: true, message: "Sick leave rule saved" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function getSickLeaveRules(filters?: {
  userId?: string;
  projectId?: string;
  effectiveDate?: string;
}): Promise<ActionResult<Array<{
  id: string;
  name: string;
  userId: string | null;
  projectId: string | null;
  brackets: Array<{
    from: number;
    to: number | null;
    percentage: number;
  }>;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  enabled: boolean;
  remark: string | null;
  userName: string | null;
  projectName: string | null;
  createdAt: Date;
  updatedAt: Date;
}>>> {
  try {
    await assertCanViewSickLeaveRules();
    void filters?.userId;
    void filters?.projectId;
    const effectiveDate = filters?.effectiveDate ? new Date(filters.effectiveDate) : null;
    const templates = await prisma.sickLeaveRuleTemplate.findMany({
      where: effectiveDate
        ? {
            enabled: true,
            effectiveFrom: { lte: effectiveDate },
            OR: [{ effectiveTo: null }, { effectiveTo: { gte: effectiveDate } }],
          }
        : undefined,
      include: {
        segments: {
          orderBy: [{ sort: "asc" }, { startDay: "asc" }],
        },
      },
      orderBy: [{ enabled: "desc" }, { effectiveFrom: "desc" }, { updatedAt: "desc" }],
    });

    const result = templates.map((template) => ({
      id: template.id,
      name: template.name,
      userId: null,
      projectId: null,
      brackets: template.segments.map((segment) => ({
        from: segment.startDay,
        to: segment.endDay,
        percentage: segment.payPercentage,
      })),
      effectiveFrom: template.effectiveFrom,
      effectiveTo: template.effectiveTo,
      enabled: template.enabled,
      remark: template.remark,
      userName: null,
      projectName: null,
      createdAt: template.createdAt,
      updatedAt: template.updatedAt,
    }));

    return { success: true, message: "Sick leave rules loaded", data: result };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function deleteSickLeaveRule(id: string): Promise<ActionResult> {
  try {
    await assertCanManageSickLeaveRules();
    await prisma.sickLeaveRuleTemplate.update({
      where: { id },
      data: { enabled: false },
    });

    revalidatePath("/settings/sick-leave-rules");
    return { success: true, message: "Sick leave rule disabled" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}
