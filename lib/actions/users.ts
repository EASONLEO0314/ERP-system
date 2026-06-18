"use server";

import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import { revalidatePath } from "next/cache";
import { EmployeeType, PermissionLevel, PermissionResource, SystemRole, UserStatus, WorkScheduleType } from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { requireSessionUser } from "@/lib/auth";
import { getErrorMessage, NotFoundError, ValidationError } from "@/lib/errors";
import { DEFAULT_PERMISSION_TEMPLATES } from "@/lib/permission-template-config";
import { hasPermission } from "@/lib/permission-service";
import { assertCanManageUsers, assertCanManageUser } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

const createUserSchema = z.object({
  username: z.string().min(3, "账号至少 3 个字符"),
  name: z.string().min(1, "请输入姓名"),
  departmentId: z.string().optional(),
  systemRole: z.nativeEnum(SystemRole),
  employeeType: z.nativeEnum(EmployeeType).optional(),
  jobLevelId: z.string().optional(),
  password: z.string().min(6, "密码至少 6 位"),
});

const updateUserSchema = z.object({
  id: z.string(),
  name: z.string().min(1, "请输入姓名"),
  departmentId: z.string().optional().nullable(),
  systemRole: z.nativeEnum(SystemRole),
  employeeType: z.nativeEnum(EmployeeType).optional(),
  jobLevelId: z.string().optional().nullable(),
  workScheduleType: z.nativeEnum(WorkScheduleType).optional(),
  standardDailyHours: z.number().min(1).max(24).optional(),
  joinedCompanyAt: z.string().datetime().optional().nullable(),
  previousWorkYears: z.number().min(0).optional().default(0),
  currentTotalWorkYears: z.number().optional().nullable(),
  annualLeaveQuota: z.number().int().optional().nullable(),
  annualLeaveBalance: z.number().optional().default(0),
});

const syncProjectsSchema = z.object({
  userId: z.string(),
  projectIds: z.array(z.string()),
});

const resetPasswordSchema = z.object({
  id: z.string(),
  password: z.string().min(6, "密码至少 6 位"),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "请输入当前密码"),
  newPassword: z.string().min(6, "新密码至少 6 位"),
});

export type ActionResult = {
  success: boolean;
  message: string;
};

async function getDefaultProjectRoleId() {
  const role = await prisma.projectRole.findFirst({
    where: { name: "FDE" },
    select: { id: true },
  });
  if (!role) throw new ValidationError("缺少默认项目角色 FDE");
  return role.id;
}

async function syncDefaultPermissionTemplateForUser(
  userId: string,
  systemRole: SystemRole,
) {
  const defaultKeys = DEFAULT_PERMISSION_TEMPLATES.map((template) => template.key);
  const targetKey = DEFAULT_PERMISSION_TEMPLATES.find(
    (template) => template.systemRole === systemRole,
  )?.key;

  if (!targetKey) return;

  const targetTemplate = await prisma.permissionTemplate.findUnique({
    where: { key: targetKey },
    select: { id: true },
  });
  if (!targetTemplate) return;

  await prisma.$transaction([
    prisma.permissionTemplateMember.deleteMany({
      where: {
        userId,
        PermissionTemplate: { key: { in: defaultKeys } },
      },
    }),
    prisma.permissionTemplateMember.upsert({
      where: {
        templateId_userId: {
          templateId: targetTemplate.id,
          userId,
        },
      },
      update: {},
      create: {
        id: randomUUID(),
        templateId: targetTemplate.id,
        userId,
      },
    }),
  ]);
}

export async function createUser(input: z.input<typeof createUserSchema>): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    await assertCanManageUsers(user);

    const parsed = createUserSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const existing = await prisma.user.findUnique({
      where: { username: parsed.data.username },
    });

    if (existing) {
      throw new ValidationError("账号已存在");
    }

    const created = await prisma.user.create({
      data: {
        username: parsed.data.username,
        name: parsed.data.name,
        departmentId: parsed.data.departmentId || null,
        systemRole: parsed.data.systemRole,
        employeeType: parsed.data.employeeType ?? EmployeeType.FULL_TIME,
        jobLevelId: parsed.data.jobLevelId || null,
        passwordHash: await bcrypt.hash(parsed.data.password, 12),
      },
    });

    await syncDefaultPermissionTemplateForUser(created.id, created.systemRole);

    await writeAuditLog({
      userId: user.id,
      resource: "User",
      action: "create",
      recordId: created.id,
      after: { id: created.id, username: created.username, systemRole: created.systemRole },
    });

    revalidatePath("/users");
    return { success: true, message: "用户创建成功" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function updateUser(input: z.input<typeof updateUserSchema>): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    await assertCanManageUsers(user);

    const parsed = updateUserSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const before = await prisma.user.findUniqueOrThrow({ where: { id: parsed.data.id } });
    const updated = await prisma.user.update({
      where: { id: parsed.data.id },
      data: {
        name: parsed.data.name,
        departmentId: parsed.data.departmentId ?? null,
        systemRole: parsed.data.systemRole,
        employeeType: parsed.data.employeeType ?? EmployeeType.FULL_TIME,
        jobLevelId: parsed.data.jobLevelId ?? null,
        ...(parsed.data.workScheduleType
          ? { workScheduleType: parsed.data.workScheduleType }
          : {}),
        ...(parsed.data.standardDailyHours !== undefined
          ? { standardDailyHours: parsed.data.standardDailyHours }
          : {}),
        // 年假相关字段更新
        ...(parsed.data.joinedCompanyAt !== undefined
          ? { joinedCompanyAt: parsed.data.joinedCompanyAt ? new Date(parsed.data.joinedCompanyAt) : null }
          : {}),
        ...(parsed.data.previousWorkYears !== undefined
          ? { previousWorkYears: parsed.data.previousWorkYears }
          : {}),
        ...(parsed.data.currentTotalWorkYears !== undefined
          ? { currentTotalWorkYears: parsed.data.currentTotalWorkYears }
          : {}),
        ...(parsed.data.annualLeaveQuota !== undefined
          ? { annualLeaveQuota: parsed.data.annualLeaveQuota }
          : {}),
        ...(parsed.data.annualLeaveBalance !== undefined
          ? { annualLeaveBalance: parsed.data.annualLeaveBalance }
          : {}),
      },
    });

    await syncDefaultPermissionTemplateForUser(updated.id, updated.systemRole);

    await writeAuditLog({
      userId: user.id,
      resource: "User",
      action: "update",
      recordId: updated.id,
      before: { systemRole: before.systemRole, status: before.status },
      after: { systemRole: updated.systemRole, status: updated.status },
    });

    revalidatePath("/users");
    return { success: true, message: "用户更新成功" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function deleteUser(id: string): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    await assertCanManageUsers(user);

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) {
      throw new NotFoundError("用户不存在");
    }

    if (target.id === user.id) {
      throw new ValidationError("不能删除当前登录账号");
    }

    if (target.systemRole === SystemRole.SUPER_ADMIN) {
      const adminCount = await prisma.user.count({
        where: {
          systemRole: SystemRole.SUPER_ADMIN,
          status: UserStatus.ACTIVE,
          id: { not: id },
        },
      });
      if (adminCount === 0) {
        throw new ValidationError("不能删除唯一的管理员账号");
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.department.updateMany({
        where: { leaderId: id },
        data: { leaderId: null },
      });

      await tx.project.updateMany({
        where: { leaderId: id },
        data: { leaderId: user.id },
      });

      await tx.dailyReport.deleteMany({ where: { userId: id } });
      await tx.user.delete({ where: { id } });
    });

    await writeAuditLog({
      userId: user.id,
      resource: "User",
      action: "delete",
      recordId: id,
      before: { username: target.username, name: target.name },
    });

    revalidatePath("/users");
    revalidatePath("/team");
    revalidatePath("/analytics");
    revalidatePath("/projects");
    return { success: true, message: "用户已删除" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function toggleUserActive(id: string): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    await assertCanManageUsers(user);

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) {
      throw new ValidationError("用户不存在");
    }

    if (target.id === user.id) {
      throw new ValidationError("不能禁用当前登录账号");
    }

    await prisma.user.update({
      where: { id },
      data: {
        status:
          target.status === UserStatus.ACTIVE ? UserStatus.INACTIVE : UserStatus.ACTIVE,
      },
    });

    revalidatePath("/users");
    return {
      success: true,
      message: target.status === UserStatus.ACTIVE ? "用户已禁用" : "用户已启用",
    };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function resetUserPassword(
  input: z.infer<typeof resetPasswordSchema>,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    await assertCanManageUsers(user);

    const parsed = resetPasswordSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    await prisma.user.update({
      where: { id: parsed.data.id },
      data: {
        passwordHash: await bcrypt.hash(parsed.data.password, 12),
      },
    });

    revalidatePath("/users");
    return { success: true, message: "密码已重置" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function changePassword(
  input: z.infer<typeof changePasswordSchema>,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();

    const parsed = changePasswordSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
    if (!dbUser) {
      throw new ValidationError("用户不存在");
    }

    const valid = await bcrypt.compare(parsed.data.currentPassword, dbUser.passwordHash);
    if (!valid) {
      throw new ValidationError("当前密码不正确");
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await bcrypt.hash(parsed.data.newPassword, 12),
      },
    });

    return { success: true, message: "密码修改成功" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function getUsers() {
  const user = await requireSessionUser();
  await assertCanManageUsers(user);

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      department: { select: { id: true, name: true } },
      jobLevel: { select: { id: true, code: true, name: true } },
      memberships: {
        include: {
          project: { select: { id: true, name: true } },
          projectRole: { select: { name: true } },
        },
      },
      ledProjects: { select: { id: true, name: true } },
    },
  });

  return users.map((u) => ({
    id: u.id,
    username: u.username,
    name: u.name,
    departmentId: u.departmentId,
    departmentName: u.department?.name ?? null,
    systemRole: u.systemRole,
    role: u.systemRole,
    employeeType: u.employeeType,
    jobLevelId: u.jobLevelId,
    jobLevel: u.jobLevel,
    workScheduleType: u.workScheduleType,
    standardDailyHours: u.standardDailyHours,
    status: u.status,
    active: u.status === UserStatus.ACTIVE,
    createdAt: u.createdAt,
    // 添加年假相关字段
    joinedCompanyAt: u.joinedCompanyAt,
    previousWorkYears: u.previousWorkYears,
    currentTotalWorkYears: u.currentTotalWorkYears,
    annualLeaveQuota: u.annualLeaveQuota,
    annualLeaveBalance: u.annualLeaveBalance,
    compTimeBalance: u.compTimeBalance,
    projects: [
      ...u.memberships.map((m) => m.project),
      ...u.ledProjects.filter((p) => !u.memberships.some((m) => m.project.id === p.id)),
    ],
    memberships: u.memberships.map((m) => ({
      project: m.project,
      projectRole: m.projectRole.name,
    })),
  }));
}

export async function getDepartments() {
  const user = await requireSessionUser();
  await assertCanManageUsers(user);

  return prisma.department.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}

export async function getJobLevels() {
  const user = await requireSessionUser();
  await assertCanManageUsers(user);

  return prisma.jobLevel.findMany({
    orderBy: { sort: "asc" },
    select: { id: true, code: true, name: true },
  });
}

export async function getAllProjectsForAssignment() {
  const user = await requireSessionUser();
  await assertCanManageUsers(user);

  return prisma.project.findMany({
    where: { status: "ACTIVE" },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}

export async function syncUserProjects(
  input: z.infer<typeof syncProjectsSchema>,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    const parsed = syncProjectsSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    if (user.systemRole === SystemRole.SUPER_ADMIN) {
      await assertCanManageUsers(user);
    } else {
      await assertCanManageUser(user, parsed.data.userId);
    }

    const defaultRoleId = await getDefaultProjectRoleId();
    const current = await prisma.projectMember.findMany({
      where: { userId: parsed.data.userId },
      select: { projectId: true },
    });
    const currentIds = new Set(current.map((m) => m.projectId));
    const targetIds = new Set(parsed.data.projectIds);

    const toAdd = parsed.data.projectIds.filter((id) => !currentIds.has(id));
    const toRemove = Array.from(currentIds).filter((id) => !targetIds.has(id));

    if (toAdd.length > 0) {
      await prisma.projectMember.createMany({
        data: toAdd.map((projectId) => ({
          projectId,
          userId: parsed.data.userId,
          projectRoleId: defaultRoleId,
        })),
      });
    }

    for (const projectId of toRemove) {
      await prisma.projectMember.delete({
        where: {
          projectId_userId: { projectId, userId: parsed.data.userId },
        },
      });
    }

    revalidatePath("/users");
    revalidatePath("/team");
    return { success: true, message: "项目分配已更新" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function getLeaders() {
  const user = await requireSessionUser();
  if (!(await hasPermission(user, PermissionResource.PROJECT, PermissionLevel.MANAGE))) {
    await assertCanManageUsers(user);
  }

  return prisma.user.findMany({
    where: {
      status: UserStatus.ACTIVE,
      systemRole: { in: [SystemRole.SUPER_ADMIN, SystemRole.LEADER] },
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true, username: true },
  });
}

export async function getMembersForProject() {
  const user = await requireSessionUser();

  if (!(await hasPermission(user, PermissionResource.PROJECT, PermissionLevel.EDIT))) {
    throw new ValidationError("无权获取成员列表");
  }

  const members = await prisma.user.findMany({
    where: {
      status: UserStatus.ACTIVE,
      systemRole: { in: [SystemRole.MEMBER, SystemRole.SALES] },
    },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      department: { select: { name: true } },
      departmentId: true,
    },
  });

  return members.map(({ id, name, department }) => ({
    id,
    name,
    department: department?.name ?? null,
  }));
}
