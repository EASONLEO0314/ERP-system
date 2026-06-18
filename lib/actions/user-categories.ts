"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { PermissionLevel, PermissionResource } from "@prisma/client";
import { z } from "zod";
import { requireSessionUser } from "@/lib/auth";
import { getErrorMessage, ValidationError } from "@/lib/errors";
import { hasPermission } from "@/lib/permission-service";
import { prisma } from "@/lib/prisma";

// 定义用户类别验证模式
const createUserCategorySchema = z.object({
  name: z.string().min(1, "请输入类别名称").max(100, "类别名称不能超过100个字符"),
  code: z.string().min(1, "请输入类别编码").max(50, "类别编码不能超过50个字符"),
});

const updateUserCategorySchema = z.object({
  id: z.string(),
  name: z.string().min(1, "请输入类别名称").max(100, "类别名称不能超过100个字符"),
  code: z.string().min(1, "请输入类别编码").max(50, "类别编码不能超过50个字符"),
});

export type ActionResult = {
  success: boolean;
  message: string;
};

// 创建用户类别
export async function createUserCategory(input: z.infer<typeof createUserCategorySchema>): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();

    // 检查用户是否有管理用户的权限
    const canManageUsers = await hasPermission(user, PermissionResource.USER, PermissionLevel.MANAGE);
    if (!canManageUsers) {
      throw new ValidationError("您没有权限创建用户类别");
    }

    const parsed = createUserCategorySchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    // 检查类别名称是否已存在
    const existingByName = await prisma.userCategory.findUnique({
      where: { name: parsed.data.name },
    });

    if (existingByName) {
      throw new ValidationError("类别名称已存在");
    }

    // 检查类别编码是否已存在
    const existingByCode = await prisma.userCategory.findUnique({
      where: { code: parsed.data.code },
    });

    if (existingByCode) {
      throw new ValidationError("类别编码已存在");
    }

    const now = new Date();

    // 创建新类别
    await prisma.userCategory.create({
      data: {
        id: randomUUID(),
        name: parsed.data.name,
        code: parsed.data.code,
        updatedAt: now,
      },
    });

    revalidatePath("/users");
    return { success: true, message: "用户类别创建成功" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

// 更新用户类别
export async function updateUserCategory(input: z.infer<typeof updateUserCategorySchema>): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();

    // 检查用户是否有管理用户的权限
    const canManageUsers = await hasPermission(user, PermissionResource.USER, PermissionLevel.MANAGE);
    if (!canManageUsers) {
      throw new ValidationError("您没有权限更新用户类别");
    }

    const parsed = updateUserCategorySchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    // 检查类别是否存在
    const existingCategory = await prisma.userCategory.findUnique({
      where: { id: parsed.data.id },
    });

    if (!existingCategory) {
      throw new ValidationError("用户类别不存在");
    }

    // 检查新名称是否与其他类别冲突
    const duplicateByName = await prisma.userCategory.findFirst({
      where: {
        name: parsed.data.name,
        id: { not: parsed.data.id }, // 排除当前类别
      },
    });

    if (duplicateByName) {
      throw new ValidationError("类别名称已存在");
    }

    // 检查新编码是否与其他类别冲突
    const duplicateByCode = await prisma.userCategory.findFirst({
      where: {
        code: parsed.data.code,
        id: { not: parsed.data.id }, // 排除当前类别
      },
    });

    if (duplicateByCode) {
      throw new ValidationError("类别编码已存在");
    }

    // 更新类别
    await prisma.userCategory.update({
      where: { id: parsed.data.id },
      data: {
        name: parsed.data.name,
        code: parsed.data.code,
      },
    });

    revalidatePath("/users");
    return { success: true, message: "用户类别更新成功" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

// 删除用户类别
export async function deleteUserCategory(id: string): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();

    // 检查用户是否有管理用户的权限
    const canManageUsers = await hasPermission(user, PermissionResource.USER, PermissionLevel.MANAGE);
    if (!canManageUsers) {
      throw new ValidationError("您没有权限删除用户类别");
    }

    // 检查是否有用户正在使用此类别
    const usersUsingCategory = await prisma.user.count({
      where: { userCategoryId: id },
    });

    if (usersUsingCategory > 0) {
      throw new ValidationError("无法删除：有用户正在使用此类别");
    }

    // 删除相关的业务规则
    await prisma.userCategoryBusinessRule.deleteMany({
      where: { categoryId: id },
    });

    // 删除类别
    await prisma.userCategory.delete({
      where: { id },
    });

    revalidatePath("/users");
    return { success: true, message: "用户类别删除成功" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

// 获取所有用户类别
export async function getAllUserCategories() {
  try {
    const user = await requireSessionUser();

    // 检查用户是否有管理用户的权限
    const canManageUsers = await hasPermission(user, PermissionResource.USER, PermissionLevel.MANAGE);
    if (!canManageUsers) {
      throw new ValidationError("您没有权限查看用户类别");
    }

    return await prisma.userCategory.findMany({
      orderBy: { sort: 'asc' },
    });
  } catch (error) {
    console.error("获取用户类别失败:", error);
    return [];
  }
}
