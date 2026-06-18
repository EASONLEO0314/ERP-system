"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import {
  PermissionLevel,
  PermissionResource,
  type ProjectCategoryBusinessRule,
  type UserCategoryBusinessRule,
} from "@prisma/client";
import { z } from "zod";
import { requireSessionUser } from "@/lib/auth";
import { getErrorMessage, ValidationError } from "@/lib/errors";
import { hasPermission } from "@/lib/permission-service";
import { prisma } from "@/lib/prisma";
import {
  CreateProjectCategoryBusinessRuleDto,
  UpdateProjectCategoryBusinessRuleDto,
  CreateUserCategoryBusinessRuleDto,
  UpdateUserCategoryBusinessRuleDto
} from "@/lib/dto/category-business-rules.dto";

export type ActionResult<T = unknown> = {
  success: boolean;
  message: string;
  data?: T;
};

// 项目类别业务规则操作
export async function createProjectCategoryBusinessRule(
  input: z.infer<typeof CreateProjectCategoryBusinessRuleDto>
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();

    // 检查用户是否有管理项目的权限
    const canManageProjects = await hasPermission(user, PermissionResource.PROJECT, PermissionLevel.MANAGE);
    if (!canManageProjects) {
      throw new ValidationError("您没有权限创建项目类别业务规则");
    }

    const parsed = CreateProjectCategoryBusinessRuleDto.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    // 检查项目类别是否存在
    const projectCategory = await prisma.projectCategory.findUnique({
      where: { id: parsed.data.categoryId },
    });

    if (!projectCategory) {
      throw new ValidationError("指定的项目类别不存在");
    }

    // 检查是否已存在业务规则
    const existingRule = await prisma.projectCategoryBusinessRule.findUnique({
      where: { categoryId: parsed.data.categoryId },
    });

    if (existingRule) {
      throw new ValidationError("该类别已存在业务规则，请更新现有规则而不是创建新的");
    }

    const now = new Date();

    // 创建业务规则
    const rule = await prisma.projectCategoryBusinessRule.create({
      data: {
        id: randomUUID(),
        categoryId: parsed.data.categoryId,
        requiredHoursPerDay: parsed.data.requiredHoursPerDay || null,
        maxOvertimeHours: parsed.data.maxOvertimeHours || null,
        requiresApproval: parsed.data.requiresApproval,
        approvalLevel: parsed.data.approvalLevel || null,
        budgetControlEnabled: parsed.data.budgetControlEnabled,
        hourlyRate: parsed.data.hourlyRate || null,
        workflowType: parsed.data.workflowType || null,
        reportFrequency: parsed.data.reportFrequency,
        allowTimeModification: parsed.data.allowTimeModification,
        updatedAt: now,
      },
    });

    revalidatePath("/projects");
    return {
      success: true,
      message: "项目类别业务规则创建成功",
      data: rule
    };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function updateProjectCategoryBusinessRule(
  input: z.infer<typeof UpdateProjectCategoryBusinessRuleDto>
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();

    // 检查用户是否有管理项目的权限
    const canManageProjects = await hasPermission(user, PermissionResource.PROJECT, PermissionLevel.MANAGE);
    if (!canManageProjects) {
      throw new ValidationError("您没有权限更新项目类别业务规则");
    }

    const parsed = UpdateProjectCategoryBusinessRuleDto.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    // 检查规则是否存在
    const existingRule = await prisma.projectCategoryBusinessRule.findUnique({
      where: { id: parsed.data.id },
    });

    if (!existingRule) {
      throw new ValidationError("项目类别业务规则不存在");
    }

    // 检查是否是指定类别的规则
    if (existingRule.categoryId !== parsed.data.categoryId) {
      throw new ValidationError("规则ID与类别ID不匹配");
    }

    // 更新业务规则
    const rule = await prisma.projectCategoryBusinessRule.update({
      where: { id: parsed.data.id },
      data: {
        requiredHoursPerDay: parsed.data.requiredHoursPerDay || null,
        maxOvertimeHours: parsed.data.maxOvertimeHours || null,
        requiresApproval: parsed.data.requiresApproval,
        approvalLevel: parsed.data.approvalLevel || null,
        budgetControlEnabled: parsed.data.budgetControlEnabled,
        hourlyRate: parsed.data.hourlyRate || null,
        workflowType: parsed.data.workflowType || null,
        reportFrequency: parsed.data.reportFrequency,
        allowTimeModification: parsed.data.allowTimeModification,
        updatedAt: new Date(),
      },
    });

    revalidatePath("/projects");
    return {
      success: true,
      message: "项目类别业务规则更新成功",
      data: rule
    };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function getProjectCategoryBusinessRule(
  categoryId: string,
): Promise<ActionResult<ProjectCategoryBusinessRule | null>> {
  try {
    const user = await requireSessionUser();

    // 检查用户是否有查看项目的权限
    const canViewProjects = await hasPermission(user, PermissionResource.PROJECT, PermissionLevel.READ);
    if (!canViewProjects) {
      throw new ValidationError("您没有权限查看项目类别业务规则");
    }

    const rule = await prisma.projectCategoryBusinessRule.findUnique({
      where: { categoryId },
    });

    return {
      success: true,
      message: "获取成功",
      data: rule
    };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

// 用户类别业务规则操作
export async function createUserCategoryBusinessRule(
  input: z.infer<typeof CreateUserCategoryBusinessRuleDto>
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();

    // 检查用户是否有管理用户的权限
    const canManageUsers = await hasPermission(user, PermissionResource.USER, PermissionLevel.MANAGE);
    if (!canManageUsers) {
      throw new ValidationError("您没有权限创建用户类别业务规则");
    }

    const parsed = CreateUserCategoryBusinessRuleDto.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    // 检查用户类别是否存在
    const userCategory = await prisma.userCategory.findUnique({
      where: { id: parsed.data.categoryId },
    });

    if (!userCategory) {
      throw new ValidationError("指定的用户类别不存在");
    }

    // 检查是否已存在业务规则
    const existingRule = await prisma.userCategoryBusinessRule.findUnique({
      where: { categoryId: parsed.data.categoryId },
    });

    if (existingRule) {
      throw new ValidationError("该类别已存在业务规则，请更新现有规则而不是创建新的");
    }

    const now = new Date();

    // 创建业务规则
    const rule = await prisma.userCategoryBusinessRule.create({
      data: {
        id: randomUUID(),
        categoryId: parsed.data.categoryId,
        salaryCalculationMethod: parsed.data.salaryCalculationMethod,
        baseSalary: parsed.data.baseSalary || null,
        overtimeRate: parsed.data.overtimeRate,
        commissionRate: parsed.data.commissionRate || null,
        defaultPermissions: parsed.data.defaultPermissions || null,
        maxProjectAccessCount: parsed.data.maxProjectAccessCount || null,
        maxConcurrentProjects: parsed.data.maxConcurrentProjects || null,
        workScheduleType: parsed.data.workScheduleType || null,
        standardDailyHours: parsed.data.standardDailyHours || null,
        allowedFeatures: parsed.data.allowedFeatures || null,
        restrictedFeatures: parsed.data.restrictedFeatures || null,
        updatedAt: now,
      },
    });

    revalidatePath("/users");
    return {
      success: true,
      message: "用户类别业务规则创建成功",
      data: rule
    };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function updateUserCategoryBusinessRule(
  input: z.infer<typeof UpdateUserCategoryBusinessRuleDto>
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();

    // 检查用户是否有管理用户的权限
    const canManageUsers = await hasPermission(user, PermissionResource.USER, PermissionLevel.MANAGE);
    if (!canManageUsers) {
      throw new ValidationError("您没有权限更新用户类别业务规则");
    }

    const parsed = UpdateUserCategoryBusinessRuleDto.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    // 检查规则是否存在
    const existingRule = await prisma.userCategoryBusinessRule.findUnique({
      where: { id: parsed.data.id },
    });

    if (!existingRule) {
      throw new ValidationError("用户类别业务规则不存在");
    }

    // 检查是否是指定类别的规则
    if (existingRule.categoryId !== parsed.data.categoryId) {
      throw new ValidationError("规则ID与类别ID不匹配");
    }

    // 更新业务规则
    const rule = await prisma.userCategoryBusinessRule.update({
      where: { id: parsed.data.id },
      data: {
        salaryCalculationMethod: parsed.data.salaryCalculationMethod,
        baseSalary: parsed.data.baseSalary || null,
        overtimeRate: parsed.data.overtimeRate,
        commissionRate: parsed.data.commissionRate || null,
        defaultPermissions: parsed.data.defaultPermissions || null,
        maxProjectAccessCount: parsed.data.maxProjectAccessCount || null,
        maxConcurrentProjects: parsed.data.maxConcurrentProjects || null,
        workScheduleType: parsed.data.workScheduleType || null,
        standardDailyHours: parsed.data.standardDailyHours || null,
        allowedFeatures: parsed.data.allowedFeatures || null,
        restrictedFeatures: parsed.data.restrictedFeatures || null,
        updatedAt: new Date(),
      },
    });

    revalidatePath("/users");
    return {
      success: true,
      message: "用户类别业务规则更新成功",
      data: rule
    };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function getUserCategoryBusinessRule(
  categoryId: string,
): Promise<ActionResult<UserCategoryBusinessRule | null>> {
  try {
    const user = await requireSessionUser();

    // 检查用户是否有查看用户的权限
    const canViewUsers = await hasPermission(user, PermissionResource.USER, PermissionLevel.READ);
    if (!canViewUsers) {
      throw new ValidationError("您没有权限查看用户类别业务规则");
    }

    const rule = await prisma.userCategoryBusinessRule.findUnique({
      where: { categoryId },
    });

    return {
      success: true,
      message: "获取成功",
      data: rule
    };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

// 获取类别业务规则的辅助函数
export async function getCategoryBusinessRules() {
  try {
    const user = await requireSessionUser();

    // 检查用户是否有查看项目的权限
    const canViewProjects = await hasPermission(user, PermissionResource.PROJECT, PermissionLevel.READ);

    if (canViewProjects) {
      const projectRules = await prisma.projectCategoryBusinessRule.findMany({
        include: {
          ProjectCategory: true
        }
      });

      return {
        success: true,
        data: {
          projectCategoryRules: projectRules
        }
      };
    } else {
      return {
        success: false,
        message: "权限不足"
      };
    }
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}
