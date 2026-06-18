"use server";

import { revalidatePath } from "next/cache";
import { EmployeePayMode, EmployeeType, SystemRole } from "@prisma/client";
import { z } from "zod";
import { requireSessionUser } from "@/lib/auth";
import { getDefaultEmployeePayRule as getDefaultEmployeePayRuleValue } from "@/lib/employee-pay-rules";
import { getErrorMessage, ValidationError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

export type ActionResult<T = void> = {
  success: boolean;
  message: string;
  data?: T;
};

const employeePayRuleInputSchema = z.object({
  id: z.string().optional(),
  userId: z.string().min(1, "请选择员工"),
  employeeType: z.nativeEnum(EmployeeType),
  payMode: z.nativeEnum(EmployeePayMode),
  standardDailyHours: z.number().min(1).max(24).default(8),
  standardWeeklyHours: z.number().min(1).max(168).default(40),
  effectiveFrom: z.string().min(1, "请选择生效日期"),
  enabled: z.boolean().default(true),
  note: z.string().optional().nullable(),
});

async function assertSuperAdmin() {
  const user = await requireSessionUser();
  if (user.systemRole !== SystemRole.SUPER_ADMIN) {
    throw new ValidationError("只有超级管理员可以管理员工计薪规则");
  }
  return user;
}

export async function getDefaultEmployeePayRule() {
  await assertSuperAdmin();
  return getDefaultEmployeePayRuleValue();
}

export async function getEmployeePayRuleUsers() {
  await assertSuperAdmin();

  const users = await prisma.user.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      employeeType: true,
      department: { select: { name: true } },
      jobLevel: { select: { name: true } },
    },
  });

  return users.map((user) => ({
    id: user.id,
    name: user.name,
    employeeType: user.employeeType,
    departmentName: user.department?.name ?? null,
    jobLevelName: user.jobLevel?.name ?? null,
  }));
}

export async function getEmployeePayRules(): Promise<ActionResult<Array<{
  id: string;
  userId: string;
  userName: string;
  departmentName: string | null;
  jobLevelName: string | null;
  employeeType: EmployeeType;
  payMode: EmployeePayMode;
  standardDailyHours: number;
  standardWeeklyHours: number;
  effectiveFrom: Date;
  enabled: boolean;
  note: string | null;
  createdAt: Date;
  updatedAt: Date;
}>>> {
  try {
    await assertSuperAdmin();

    const rules = await prisma.employeePayRule.findMany({
      include: {
        User: {
          select: {
            name: true,
            department: { select: { name: true } },
            jobLevel: { select: { name: true } },
          },
        },
      },
      orderBy: [{ enabled: "desc" }, { effectiveFrom: "desc" }, { updatedAt: "desc" }],
    });

    return {
      success: true,
      message: "获取员工计薪规则成功",
      data: rules.map((rule) => ({
        id: rule.id,
        userId: rule.userId,
        userName: rule.User.name,
        departmentName: rule.User.department?.name ?? null,
        jobLevelName: rule.User.jobLevel?.name ?? null,
        employeeType: rule.employeeType,
        payMode: rule.payMode,
        standardDailyHours: rule.standardDailyHours,
        standardWeeklyHours: rule.standardWeeklyHours,
        effectiveFrom: rule.effectiveFrom,
        enabled: rule.enabled,
        note: rule.note,
        createdAt: rule.createdAt,
        updatedAt: rule.updatedAt,
      })),
    };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function createOrUpdateEmployeePayRule(
  input: z.input<typeof employeePayRuleInputSchema>,
): Promise<ActionResult> {
  try {
    await assertSuperAdmin();
    const parsed = employeePayRuleInputSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const data = {
      userId: parsed.data.userId,
      employeeType: parsed.data.employeeType,
      payMode: parsed.data.payMode,
      standardDailyHours: parsed.data.standardDailyHours,
      standardWeeklyHours: parsed.data.standardWeeklyHours,
      effectiveFrom: new Date(parsed.data.effectiveFrom),
      enabled: parsed.data.enabled,
      note: parsed.data.note?.trim() || null,
    };

    await prisma.$transaction(async (tx) => {
      if (data.enabled) {
        await tx.employeePayRule.updateMany({
          where: {
            userId: data.userId,
            enabled: true,
            ...(parsed.data.id ? { id: { not: parsed.data.id } } : {}),
          },
          data: { enabled: false },
        });
      }

      if (parsed.data.id) {
        await tx.employeePayRule.update({
          where: { id: parsed.data.id },
          data,
        });
        return;
      }

      await tx.employeePayRule.create({ data });
    });

    revalidatePath("/settings/employee-pay-rules");
    return {
      success: true,
      message: parsed.data.id ? "员工计薪规则已更新" : "员工计薪规则已创建",
    };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}
