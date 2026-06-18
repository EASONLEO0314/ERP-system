"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import {
  LeaveType,
  type Prisma,
  PermissionLevel,
  PermissionResource,
  SystemRole,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/auth";
import {
  salaryRuleConfigSchema,
} from "@/lib/dto/salary-rules.dto";
import { getErrorMessage, ValidationError } from "@/lib/errors";
import { hasPermission } from "@/lib/permission-service";
import { calculatePayrollForPeriod } from "@/lib/payroll-calculation-service";

export type ActionResult<T = void> = {
  success: boolean;
  message: string;
  data?: T;
};

/**
 * 创建或更新薪资规则配置
 */
export async function createOrUpdateSalaryRuleConfig(
  input: z.infer<typeof salaryRuleConfigSchema>
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();

    // 验证权限：需要有USER管理权限或相应资源的管理权限
    const hasManagePermission = await hasPermission(
      user,
      PermissionResource.USER,
      PermissionLevel.MANAGE
    );

    if (!hasManagePermission) {
      throw new ValidationError("无权管理薪资规则配置");
    }

    // 验证输入
    const parsed = salaryRuleConfigSchema.parse(input);

    // 检查是否存在冲突的有效规则（对于相同的项目或用户，在相同的时间范围内）
    const conflictingRules = await prisma.salaryRuleConfig.findFirst({
      where: {
        AND: [
          parsed.projectId ? { projectId: parsed.projectId } : { projectId: null },
          parsed.userId ? { userId: parsed.userId } : { userId: null },
          {
            OR: [
              {
                effectiveFrom: { lte: new Date(parsed.effectiveFrom) },
                effectiveTo: { gte: new Date(parsed.effectiveFrom) }
              },
              {
                effectiveFrom: { lte: new Date(parsed.effectiveFrom) },
                effectiveTo: null
              },
              ...(parsed.effectiveTo
                ? [
                    {
                      effectiveFrom: { lte: new Date(parsed.effectiveTo) },
                      effectiveTo: { gte: new Date(parsed.effectiveTo) }
                    },
                    {
                      effectiveFrom: { gte: new Date(parsed.effectiveFrom) },
                      effectiveTo: { lte: new Date(parsed.effectiveTo) }
                    }
                  ]
                : [
                    {
                      effectiveFrom: { gte: new Date(parsed.effectiveFrom) },
                      effectiveTo: null
                    }
                  ]
              )
            ]
          }
        ]
      }
    });

    if (conflictingRules && (!parsed.id || conflictingRules.id !== parsed.id)) {
      throw new ValidationError("在指定时间范围内已存在规则配置，请调整生效日期或修改现有规则");
    }

    // 执行创建或更新
    if (parsed.id) {
      // 更新现有规则
      await prisma.salaryRuleConfig.update({
        where: { id: parsed.id },
        data: {
          projectId: parsed.projectId,
          userId: parsed.userId,
          hourlyRatePercentage: parsed.hourlyRatePercentage,
          annualLeavePayPercentage: parsed.annualLeavePayPercentage,
          compTimePayPercentage: parsed.compTimePayPercentage,
          personalLeavePayPercentage: parsed.personalLeavePayPercentage,
          standardDailyHours: parsed.standardDailyHours,
          effectiveFrom: new Date(parsed.effectiveFrom),
          effectiveTo: parsed.effectiveTo ? new Date(parsed.effectiveTo) : null,
        },
      });

      revalidatePath("/settings/salary-rules"); // 更新缓存路径
      return { success: true, message: "薪资规则配置已更新" };
    } else {
      // 创建新规则
      await prisma.salaryRuleConfig.create({
        data: {
          projectId: parsed.projectId,
          userId: parsed.userId,
          hourlyRatePercentage: parsed.hourlyRatePercentage,
          annualLeavePayPercentage: parsed.annualLeavePayPercentage,
          compTimePayPercentage: parsed.compTimePayPercentage,
          personalLeavePayPercentage: parsed.personalLeavePayPercentage,
          standardDailyHours: parsed.standardDailyHours,
          effectiveFrom: new Date(parsed.effectiveFrom),
          effectiveTo: parsed.effectiveTo ? new Date(parsed.effectiveTo) : null,
        },
      });

      revalidatePath("/settings/salary-rules"); // 更新缓存路径
      return { success: true, message: "薪资规则配置已创建" };
    }
  } catch (error) {
    if (error instanceof ValidationError) {
      return { success: false, message: error.message };
    }
    return { success: false, message: getErrorMessage(error) };
  }
}

/**
 * 删除薪资规则配置
 */
export async function deleteSalaryRuleConfig(id: string): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();

    // 验证权限
    const hasManagePermission = await hasPermission(
      user,
      PermissionResource.USER,
      PermissionLevel.MANAGE
    );

    if (!hasManagePermission) {
      throw new ValidationError("无权删除薪资规则配置");
    }

    // 查找要删除的规则
    const rule = await prisma.salaryRuleConfig.findUnique({
      where: { id },
    });

    if (!rule) {
      throw new ValidationError("薪资规则配置不存在");
    }

    // 删除规则
    await prisma.salaryRuleConfig.delete({
      where: { id },
    });

    revalidatePath("/settings/salary-rules"); // 更新缓存路径
    return { success: true, message: "薪资规则配置已删除" };
  } catch (error) {
    if (error instanceof ValidationError) {
      return { success: false, message: error.message };
    }
    return { success: false, message: getErrorMessage(error) };
  }
}

/**
 * 获取薪资规则配置列表
 */
export async function getSalaryRuleConfigs(filters?: {
  projectId?: string;
  userId?: string;
  effectiveDate?: string; // 特定日期，返回对该日期有效的规则
}): Promise<ActionResult<Array<{
  id: string;
  projectId: string | null;
  userId: string | null;
  hourlyRatePercentage: number;
  annualLeavePayPercentage: number;
  compTimePayPercentage: number;
  personalLeavePayPercentage: number;
  standardDailyHours: number;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  projectName: string | null;
  userName: string | null;
  createdAt: Date;
  updatedAt: Date;
}>>> {
  try {
    const user = await requireSessionUser();

    // 验证权限
    const hasManagePermission = await hasPermission(
      user,
      PermissionResource.USER,
      PermissionLevel.MANAGE
    ) || await hasPermission(
      user,
      PermissionResource.USER,
      PermissionLevel.READ
    );

    if (!hasManagePermission) {
      throw new ValidationError("无权查看薪资规则配置");
    }

    const whereClause: Prisma.SalaryRuleConfigWhereInput = {};

    // 应用过滤器
    if (filters?.projectId) {
      whereClause.projectId = filters.projectId;
    }
    if (filters?.userId) {
      whereClause.userId = filters.userId;
    }
    if (filters?.effectiveDate) {
      const date = new Date(filters.effectiveDate);
      whereClause.OR = [
        {
          effectiveFrom: { lte: date },
          effectiveTo: { gte: date }
        },
        {
          effectiveFrom: { lte: date },
          effectiveTo: null
        }
      ];
    }

    const rules = await prisma.salaryRuleConfig.findMany({
      where: whereClause,
      include: {
        Project: { select: { name: true } },
        User: { select: { name: true } },
      },
      orderBy: [
        { effectiveFrom: 'desc' },
        { updatedAt: 'desc' }
      ]
    });

    const result = rules.map(rule => ({
      id: rule.id,
      projectId: rule.projectId,
      userId: rule.userId,
      hourlyRatePercentage: rule.hourlyRatePercentage,
      annualLeavePayPercentage: rule.annualLeavePayPercentage,
      compTimePayPercentage: rule.compTimePayPercentage,
      personalLeavePayPercentage: rule.personalLeavePayPercentage,
      standardDailyHours: rule.standardDailyHours,
      effectiveFrom: rule.effectiveFrom,
      effectiveTo: rule.effectiveTo,
      projectName: rule.Project?.name || null,
      userName: rule.User?.name || null,
      createdAt: rule.createdAt,
      updatedAt: rule.updatedAt,
    }));

    return { success: true, message: "获取薪资规则配置成功", data: result };
  } catch (error) {
    if (error instanceof ValidationError) {
      return { success: false, message: error.message };
    }
    return { success: false, message: getErrorMessage(error) };
  }
}

/**
 * 获取特定用户和日期的薪资规则
 */
export async function getEffectiveSalaryRuleForUser(
  userId: string,
  date: Date
): Promise<ActionResult<{
  id: string;
  hourlyRatePercentage: number;
  annualLeavePayPercentage: number;
  compTimePayPercentage: number;
  personalLeavePayPercentage: number;
  standardDailyHours: number;
  sickLeavePayPercentages: unknown;
  effectiveFrom: Date;
  effectiveTo: Date | null;
} | null>> {
  try {
    const user = await requireSessionUser();

    // 验证权限
    const hasManagePermission = await hasPermission(
      user,
      PermissionResource.USER,
      PermissionLevel.MANAGE
    ) || await hasPermission(
      user,
      PermissionResource.USER,
      PermissionLevel.READ
    );

    if (!hasManagePermission) {
      throw new ValidationError("无权查看薪资规则");
    }

    // 查找用户特定规则
    const userRule = await prisma.salaryRuleConfig.findFirst({
      where: {
        userId,
        OR: [
          {
            effectiveFrom: { lte: date },
            effectiveTo: { gte: date }
          },
          {
            effectiveFrom: { lte: date },
            effectiveTo: null
          }
        ]
      },
      orderBy: { effectiveFrom: 'desc' }
    });

    if (userRule) {
      return {
        success: true,
        message: "获取用户特定薪资规则成功",
        data: {
          id: userRule.id,
          hourlyRatePercentage: userRule.hourlyRatePercentage,
          annualLeavePayPercentage: userRule.annualLeavePayPercentage,
          compTimePayPercentage: userRule.compTimePayPercentage,
          personalLeavePayPercentage: userRule.personalLeavePayPercentage,
          standardDailyHours: userRule.standardDailyHours,
          sickLeavePayPercentages: userRule.sickLeavePayPercentages,
          effectiveFrom: userRule.effectiveFrom,
          effectiveTo: userRule.effectiveTo,
        }
      };
    }

    // 如果没有用户特定规则，查找全局规则
    const globalRule = await prisma.salaryRuleConfig.findFirst({
      where: {
        userId: null,
        projectId: null,
        OR: [
          {
            effectiveFrom: { lte: date },
            effectiveTo: { gte: date }
          },
          {
            effectiveFrom: { lte: date },
            effectiveTo: null
          }
        ]
      },
      orderBy: { effectiveFrom: 'desc' }
    });

    if (globalRule) {
      return {
        success: true,
        message: "获取全局薪资规则成功",
        data: {
          id: globalRule.id,
          hourlyRatePercentage: globalRule.hourlyRatePercentage,
          annualLeavePayPercentage: globalRule.annualLeavePayPercentage,
          compTimePayPercentage: globalRule.compTimePayPercentage,
          personalLeavePayPercentage: globalRule.personalLeavePayPercentage,
          standardDailyHours: globalRule.standardDailyHours,
          sickLeavePayPercentages: globalRule.sickLeavePayPercentages,
          effectiveFrom: globalRule.effectiveFrom,
          effectiveTo: globalRule.effectiveTo,
        }
      };
    }

    // 如果都没有找到，则返回默认规则
    return {
      success: true,
      message: "未找到特定薪资规则，使用默认值",
      data: {
        id: "default",
        hourlyRatePercentage: 100.0,
        annualLeavePayPercentage: 100.0,
        compTimePayPercentage: 100.0,
        personalLeavePayPercentage: 0.0,
        standardDailyHours: 8.0,
        sickLeavePayPercentages: [],
        effectiveFrom: new Date("1970-01-01"),
        effectiveTo: null,
      }
    };
  } catch (error) {
    if (error instanceof ValidationError) {
      return { success: false, message: error.message };
    }
    return { success: false, message: getErrorMessage(error) };
  }
}

/**
 * 获取特定项目和日期的薪资规则
 */
export async function getEffectiveSalaryRuleForProject(
  projectId: string,
  date: Date
): Promise<ActionResult<{
  id: string;
  hourlyRatePercentage: number;
  annualLeavePayPercentage: number;
  compTimePayPercentage: number;
  personalLeavePayPercentage: number;
  standardDailyHours: number;
  effectiveFrom: Date;
  effectiveTo: Date | null;
} | null>> {
  try {
    const user = await requireSessionUser();

    // 验证权限
    const hasManagePermission = await hasPermission(
      user,
      PermissionResource.PROJECT,
      PermissionLevel.MANAGE
    ) || await hasPermission(
      user,
      PermissionResource.PROJECT,
      PermissionLevel.READ
    );

    if (!hasManagePermission) {
      throw new ValidationError("无权查看项目薪资规则");
    }

    // 查找项目特定规则
    const projectRule = await prisma.salaryRuleConfig.findFirst({
      where: {
        projectId,
        OR: [
          {
            effectiveFrom: { lte: date },
            effectiveTo: { gte: date }
          },
          {
            effectiveFrom: { lte: date },
            effectiveTo: null
          }
        ]
      },
      orderBy: { effectiveFrom: 'desc' }
    });

    if (projectRule) {
      return {
        success: true,
        message: "获取项目特定薪资规则成功",
        data: {
          id: projectRule.id,
          hourlyRatePercentage: projectRule.hourlyRatePercentage,
          annualLeavePayPercentage: projectRule.annualLeavePayPercentage,
          compTimePayPercentage: projectRule.compTimePayPercentage,
          personalLeavePayPercentage: projectRule.personalLeavePayPercentage,
          standardDailyHours: projectRule.standardDailyHours,
          effectiveFrom: projectRule.effectiveFrom,
          effectiveTo: projectRule.effectiveTo,
        }
      };
    }

    // 如果没有项目特定规则，查找全局规则
    const globalRule = await prisma.salaryRuleConfig.findFirst({
      where: {
        projectId: null,
        userId: null,
        OR: [
          {
            effectiveFrom: { lte: date },
            effectiveTo: { gte: date }
          },
          {
            effectiveFrom: { lte: date },
            effectiveTo: null
          }
        ]
      },
      orderBy: { effectiveFrom: 'desc' }
    });

    if (globalRule) {
      return {
        success: true,
        message: "获取全局薪资规则成功",
        data: {
          id: globalRule.id,
          hourlyRatePercentage: globalRule.hourlyRatePercentage,
          annualLeavePayPercentage: globalRule.annualLeavePayPercentage,
          compTimePayPercentage: globalRule.compTimePayPercentage,
          personalLeavePayPercentage: globalRule.personalLeavePayPercentage,
          standardDailyHours: globalRule.standardDailyHours,
          effectiveFrom: globalRule.effectiveFrom,
          effectiveTo: globalRule.effectiveTo,
        }
      };
    }

    // 如果都没有找到，则返回默认规则
    return {
      success: true,
      message: "未找到特定薪资规则，使用默认值",
      data: {
        id: "default",
        hourlyRatePercentage: 100.0,
        annualLeavePayPercentage: 100.0,
        compTimePayPercentage: 100.0,
        personalLeavePayPercentage: 0.0,
        standardDailyHours: 8.0,
        effectiveFrom: new Date("1970-01-01"),
        effectiveTo: null,
      }
    };
  } catch (error) {
    if (error instanceof ValidationError) {
      return { success: false, message: error.message };
    }
    return { success: false, message: getErrorMessage(error) };
  }
}

/**
 * 计算薪资并保存快照
 */
export async function calculateAndSaveSalarySnapshot(
  userId: string,
  period: string, // 格式: "YYYY-MM"
  date: Date
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();

    // 验证权限
    const hasManagePermission = await hasPermission(
      user,
      PermissionResource.USER,
      PermissionLevel.MANAGE
    );

    if (!hasManagePermission) {
      throw new ValidationError("无权计算和保存薪资快照");
    }

    // 获取用户信息
    const userInfo = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!userInfo) {
      throw new ValidationError("用户不存在");
    }

    const [year, month] = period.split('-').map(Number);
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59, 999);
    const requestedCalculationDate = date.toISOString();
    const salary = await calculatePayrollForPeriod(userId, startDate, endDate);
    const totalHours = salary.workHours;
    const annualLeaveHours = salary.annualLeaveHours;
    const compTimeHours = salary.compTimeHours;
    const personalLeaveHours = salary.personalLeaveHours;
    const overtimeHours = salary.overtimeHours;
    const salaryDetails = {
      totalHours: salary.workHours,
      workHours: salary.workHours,
      annualLeaveHours: salary.annualLeaveHours,
      sickLeaveHours: salary.sickLeaveHours,
      compTimeHours: salary.compTimeHours,
      personalLeaveHours: salary.personalLeaveHours,
      leaveTypeHours: {
        [LeaveType.ANNUAL_LEAVE]: salary.annualLeaveHours,
        [LeaveType.SICK_LEAVE]: salary.sickLeaveHours,
        [LeaveType.PERSONAL_LEAVE]: salary.personalLeaveHours,
        [LeaveType.COMPENSATORY_TIME]: salary.compTimeHours,
      },
      overtimeHours: salary.overtimeHours,
      salaryHours: salary.salaryHours,
      salaryDays: salary.salaryDays,
      standardDailyHours: salary.standardDailyHours,
      nonPayableAnnualLeaveHours: salary.nonPayableAnnualLeaveHours,
      nonPayableCompTimeHours: salary.nonPayableCompTimeHours,
      nonPayableLeaveReasons: salary.nonPayableLeaveReasons,
      employeePayRule: salary.employeePayRule,
      requestedCalculationDate,
      calculatedAt: salary.calculatedAt,
    };

    // 检查是否已存在相同期间的快照
    const existingSnapshot = await prisma.salaryRecordSnapshot.findUnique({
      where: {
        userId_period: {
          userId,
          period
        }
      }
    });

    if (existingSnapshot) {
      // 更新现有快照
      await prisma.salaryRecordSnapshot.update({
        where: {
          userId_period: {
            userId,
            period
          }
        },
        data: {
          totalHours,
          annualLeaveHours,
          compTimeHours,
          personalLeaveHours,
          overtimeHours,
          salaryDetails,
          ruleSnapshot: salary.ruleSnapshot,
          calculatedAt: new Date(),
          calculatedBy: user.id,
        }
      });
    } else {
      // 创建新的快照
      await prisma.salaryRecordSnapshot.create({
        data: {
          userId,
          period,
          totalHours,
          annualLeaveHours,
          compTimeHours,
          personalLeaveHours,
          overtimeHours,
          salaryDetails,
          ruleSnapshot: salary.ruleSnapshot,
          calculatedBy: user.id,
        }
      });
    }

    revalidatePath(`/users/${userId}/salary-snapshots`);
    return { success: true, message: "薪资快照计算并保存成功" };
  } catch (error) {
    if (error instanceof ValidationError) {
      return { success: false, message: error.message };
    }
    return { success: false, message: getErrorMessage(error) };
  }
}

/**
 * 获取薪资快照列表
 */
export async function getSalarySnapshots(
  userId?: string,
  period?: string
): Promise<ActionResult<Array<{
  id: string;
  userId: string;
  period: string;
  totalHours: number;
  annualLeaveHours: number;
  compTimeHours: number;
  personalLeaveHours: number;
  overtimeHours: number;
  salaryDetails: unknown;
  ruleSnapshot: unknown;
  calculatedAt: Date;
  calculatedBy: string;
  confirmedAt: Date | null;
  confirmedBy: string | null;
  userName: string;
}>>> {
  try {
    const sessionUser = await requireSessionUser();

    // 验证权限
    const hasManagePermission = await hasPermission(
      sessionUser,
      PermissionResource.USER,
      PermissionLevel.MANAGE
    ) || await hasPermission(
      sessionUser,
      PermissionResource.USER,
      PermissionLevel.READ
    );

    if (!hasManagePermission) {
      throw new ValidationError("无权查看薪资快照");
    }

    const whereClause: Prisma.SalaryRecordSnapshotWhereInput = {};

    // 只能查看自己或下属的薪资快照，除非是超级管理员
    if (sessionUser.systemRole !== SystemRole.SUPER_ADMIN) {
      if (userId) {
        // 验证是否有权限查看该用户
        const canViewUser = await hasPermission(
          sessionUser,
          PermissionResource.USER,
          PermissionLevel.READ
        );

        if (!canViewUser) {
          throw new ValidationError("无权查看该用户薪资快照");
        }
      }
    }

    if (userId) {
      whereClause.userId = userId;
    }
    if (period) {
      whereClause.period = period;
    }

    const snapshots = await prisma.salaryRecordSnapshot.findMany({
      where: whereClause,
      include: {
        user: {
          select: { name: true }
        }
      },
      orderBy: [
        { period: 'desc' },
        { calculatedAt: 'desc' }
      ]
    });

    const result = snapshots.map(snapshot => ({
      id: snapshot.id,
      userId: snapshot.userId,
      period: snapshot.period,
      totalHours: snapshot.totalHours,
      annualLeaveHours: snapshot.annualLeaveHours,
      compTimeHours: snapshot.compTimeHours,
      personalLeaveHours: snapshot.personalLeaveHours,
      overtimeHours: snapshot.overtimeHours,
      salaryDetails: snapshot.salaryDetails,
      ruleSnapshot: snapshot.ruleSnapshot,
      calculatedAt: snapshot.calculatedAt,
      calculatedBy: snapshot.calculatedBy,
      confirmedAt: snapshot.confirmedAt,
      confirmedBy: snapshot.confirmedBy,
      userName: snapshot.user.name,
    }));

    return { success: true, message: "获取薪资快照成功", data: result };
  } catch (error) {
    if (error instanceof ValidationError) {
      return { success: false, message: error.message };
    }
    return { success: false, message: getErrorMessage(error) };
  }
}
