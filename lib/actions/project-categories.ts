"use server";

import { revalidatePath } from "next/cache";
import { PermissionLevel, PermissionResource } from "@prisma/client";
import { z } from "zod";
import { requireSessionUser } from "@/lib/auth";
import { getErrorMessage, ValidationError } from "@/lib/errors";
import { hasPermission } from "@/lib/permission-service";
import { prisma } from "@/lib/prisma";

// 导入业务规则引擎

const createCategorySchema = z.object({
  name: z.string().min(1, "请输入类别名称").max(100, "类别名称不能超过100个字符"),
  templateKey: z.string().min(1, "请选择模板类型"),
});

const updateCategorySchema = z.object({
  id: z.string(),
  name: z.string().min(1, "请输入类别名称").max(100, "类别名称不能超过100个字符"),
});

export type ActionResult = {
  success: boolean;
  message: string;
};

export async function createProjectCategory(input: z.infer<typeof createCategorySchema>): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();

    // 检查用户是否有管理项目的权限
    const canManageProjects = await hasPermission(user, PermissionResource.PROJECT, PermissionLevel.MANAGE);
    if (!canManageProjects) {
      throw new ValidationError("您没有权限创建项目类别");
    }

    const parsed = createCategorySchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    // 检查类别名称是否已存在
    const existingCategory = await prisma.projectCategory.findUnique({
      where: { name: parsed.data.name },
    });

    if (existingCategory) {
      throw new ValidationError("类别名称已存在");
    }

    // 创建新类别
    await prisma.projectCategory.create({
      data: {
        name: parsed.data.name,
        templateKey: parsed.data.templateKey,
      },
    });

    revalidatePath("/projects");
    return { success: true, message: "项目类别创建成功" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function updateProjectCategory(input: z.infer<typeof updateCategorySchema>): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();

    // 检查用户是否有管理项目的权限
    const canManageProjects = await hasPermission(user, PermissionResource.PROJECT, PermissionLevel.MANAGE);
    if (!canManageProjects) {
      throw new ValidationError("您没有权限更新项目类别");
    }

    const parsed = updateCategorySchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    // 检查类别是否存在
    const existingCategory = await prisma.projectCategory.findUnique({
      where: { id: parsed.data.id },
    });

    if (!existingCategory) {
      throw new ValidationError("项目类别不存在");
    }

    // 检查新名称是否与其他类别冲突
    const duplicateCategory = await prisma.projectCategory.findFirst({
      where: {
        name: parsed.data.name,
        id: { not: parsed.data.id }, // 排除当前类别
      },
    });

    if (duplicateCategory) {
      throw new ValidationError("类别名称已存在");
    }

    // 更新类别
    await prisma.projectCategory.update({
      where: { id: parsed.data.id },
      data: {
        name: parsed.data.name,
      },
    });

    revalidatePath("/projects");
    return { success: true, message: "项目类别更新成功" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function deleteProjectCategory(id: string): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();

    // 检查用户是否有管理项目的权限
    const canManageProjects = await hasPermission(user, PermissionResource.PROJECT, PermissionLevel.MANAGE);
    if (!canManageProjects) {
      throw new ValidationError("您没有权限删除项目类别");
    }

    // 检查是否有项目正在使用此类别
    const projectsUsingCategory = await prisma.project.count({
      where: { categoryId: id },
    });

    if (projectsUsingCategory > 0) {
      throw new ValidationError("无法删除：有项目正在使用此类别");
    }

    // 删除相关的业务规则
    await prisma.projectCategoryBusinessRule.deleteMany({
      where: { categoryId: id },
    });

    // 删除类别
    await prisma.projectCategory.delete({
      where: { id },
    });

    revalidatePath("/projects");
    return { success: true, message: "项目类别删除成功" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}
