"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSessionUser } from "@/lib/auth";
import { assertCanManageUsers } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getErrorMessage, NotFoundError, ValidationError } from "@/lib/errors";
import { writeAuditLog } from "@/lib/audit";

const createDepartmentSchema = z.object({
  name: z.string().min(1, "部门名称不能为空").max(100, "部门名称不能超过100个字符"),
  parentId: z.string().optional().nullable(),
});

const updateDepartmentSchema = z.object({
  id: z.string(),
  name: z.string().min(1, "部门名称不能为空").max(100, "部门名称不能超过100个字符"),
  parentId: z.string().optional().nullable(),
});

export type ActionResult = {
  success: boolean;
  message: string;
};

async function checkForCircularReference(parentId: string | null, currentId: string | null): Promise<boolean> {
  if (!parentId) return false;

  // 如果正在更新现有部门，则跳过对自身的检查
  if (currentId === parentId) return false;

  // 检查是否形成了循环引用
  let currentParentId: string | null = parentId;
  while (currentParentId) {
    if (currentParentId === currentId) {
      return true; // 发现循环引用
    }

    const parentDept = await prisma.department.findUnique({
      where: { id: currentParentId },
      select: { parentId: true }
    }) as { parentId: string | null } | null;

    if (!parentDept) break;
    currentParentId = parentDept.parentId;
  }

  return false;
}

export async function createDepartment(input: z.infer<typeof createDepartmentSchema>): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    await assertCanManageUsers(user);

    const parsed = createDepartmentSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    // 检查部门名称是否已存在
    const existing = await prisma.department.findUnique({
      where: { name: parsed.data.name },
    });

    if (existing) {
      throw new ValidationError("部门名称已存在");
    }

    // 检查父部门是否存在
    if (parsed.data.parentId) {
      const parentExists = await prisma.department.findUnique({
        where: { id: parsed.data.parentId },
      });

      if (!parentExists) {
        throw new ValidationError("指定的父部门不存在");
      }

      // 检查是否形成循环引用
      if (await checkForCircularReference(parsed.data.parentId, null)) {
        throw new ValidationError("不能形成部门层级循环引用");
      }
    }

    const created = await prisma.department.create({
      data: {
        name: parsed.data.name,
        parentId: parsed.data.parentId || null,
      },
    });

    await writeAuditLog({
      userId: user.id,
      resource: "Department",
      action: "create",
      recordId: created.id,
      after: { id: created.id, name: created.name },
    });

    revalidatePath("/users");
    revalidatePath("/team");
    return { success: true, message: "部门创建成功" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function updateDepartment(input: z.infer<typeof updateDepartmentSchema>): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    await assertCanManageUsers(user);

    const parsed = updateDepartmentSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const { id, name, parentId } = parsed.data;

    // 检查部门是否存在
    const existing = await prisma.department.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundError("部门不存在");
    }

    // 检查是否有同名的其他部门
    const sameName = await prisma.department.findFirst({
      where: {
        name,
        id: { not: id }, // 排除当前更新的部门
      },
    });

    if (sameName) {
      throw new ValidationError("部门名称已存在");
    }

    // 检查父部门是否存在
    if (parentId) {
      const parentExists = await prisma.department.findUnique({
        where: { id: parentId },
      });

      if (!parentExists) {
        throw new ValidationError("指定的父部门不存在");
      }

      // 检查是否形成循环引用
      if (await checkForCircularReference(parentId, id)) {
        throw new ValidationError("不能形成部门层级循环引用");
      }
    }

    const before = { ...existing }; // 复制原始数据

    const updated = await prisma.department.update({
      where: { id },
      data: {
        name,
        parentId: parentId || null,
      },
    });

    await writeAuditLog({
      userId: user.id,
      resource: "Department",
      action: "update",
      recordId: updated.id,
      before: { name: before.name, parentId: before.parentId },
      after: { name: updated.name, parentId: updated.parentId },
    });

    revalidatePath("/users");
    revalidatePath("/team");
    return { success: true, message: "部门更新成功" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function deleteDepartment(id: string): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    await assertCanManageUsers(user);

    const existing = await prisma.department.findUnique({
      where: { id },
      include: {
        users: true,        // 部门下的所有用户
        children: true,     // 子部门
      },
    });

    if (!existing) {
      throw new NotFoundError("部门不存在");
    }

    // 检查是否有子部门，如果有则不允许删除
    if (existing.children.length > 0) {
      throw new ValidationError("该部门下存在子部门，请先删除或移动子部门");
    }

    // 检查是否有用户属于该部门，如果有则不允许删除
    if (existing.users.length > 0) {
      throw new ValidationError("该部门下存在用户，请先将用户移到其他部门");
    }

    await prisma.department.delete({
      where: { id },
    });

    await writeAuditLog({
      userId: user.id,
      resource: "Department",
      action: "delete",
      recordId: id,
      before: { id: existing.id, name: existing.name },
    });

    revalidatePath("/users");
    revalidatePath("/team");
    return { success: true, message: "部门删除成功" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function getDepartmentsWithChildren() {
  const user = await requireSessionUser();
  await assertCanManageUsers(user);

  // 获取所有部门
  const allDepts = await prisma.department.findMany({
    orderBy: { name: "asc" },
  });

  // 构建层级结构
  const buildTree = (parentId: string | null): any[] => { // eslint-disable-line @typescript-eslint/no-explicit-any
    return allDepts
      .filter(dept => dept.parentId === parentId)
      .map(dept => ({
        ...dept,
        children: buildTree(dept.id),
      }));
  };

  return buildTree(null);
}

export async function getAllDepartments() {
  const user = await requireSessionUser();
  await assertCanManageUsers(user);

  return prisma.department.findMany({
    orderBy: { name: "asc" },
    include: {
      parent: { select: { id: true, name: true } },
      children: { select: { id: true, name: true } },
      users: { select: { id: true, name: true } },
    },
  });
}

export async function getDepartmentHierarchy() {
  const user = await requireSessionUser();
  await assertCanManageUsers(user);

  // 从数据库中获取所有部门信息
  const departments = await prisma.department.findMany({
    orderBy: { name: "asc" },
  });

  // 将部门转换为层级结构
  type DepartmentNode = {
    id: string;
    name: string;
    parentId: string | null;
    children: DepartmentNode[];
  };

  const map = new Map<string, DepartmentNode>();
  const roots: DepartmentNode[] = [];

  // 先创建所有节点
  departments.forEach(dept => {
    map.set(dept.id, { ...dept, children: [] });
  });

  // 再建立父子关系
  departments.forEach(dept => {
    const node = map.get(dept.id);
    if (node) {
      if (dept.parentId) {
        const parentNode = map.get(dept.parentId);
        if (parentNode) {
          parentNode.children.push(node);
        } else {
          roots.push(node);
        }
      } else {
        roots.push(node);
      }
    }
  });

  return roots;
}