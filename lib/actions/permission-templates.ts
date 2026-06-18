"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import {
  PermissionLevel,
  PermissionResource,
  PermissionScope,
  UserStatus,
} from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { requireSessionUser } from "@/lib/auth";
import { getErrorMessage, ValidationError } from "@/lib/errors";
import {
  PERMISSION_RESOURCE_GROUPS,
  decodePermissionActions,
  encodePermissionActions,
} from "@/lib/permission-template-config";
import { hasPermission } from "@/lib/permission-service";
import { prisma } from "@/lib/prisma";
import type { ActionResult } from "@/lib/actions/users";

const templateSchema = z.object({
  name: z.string().min(1, "请输入模板名称"),
  description: z.string().optional(),
});

const updateTemplateSchema = templateSchema.extend({
  id: z.string(),
});

const ruleSchema = z.object({
  resource: z.nativeEnum(PermissionResource),
  level: z.nativeEnum(PermissionLevel),
  scope: z.nativeEnum(PermissionScope),
  actions: z.array(z.string()).optional(),
});

const updateRulesSchema = z.object({
  templateId: z.string(),
  rules: z.array(ruleSchema),
});

const membersSchema = z.object({
  templateId: z.string(),
  userIds: z.array(z.string()).min(1, "请选择成员"),
});

const removeMemberSchema = z.object({
  templateId: z.string(),
  userId: z.string(),
});

async function assertCanManagePermissionTemplates() {
  const user = await requireSessionUser();
  const allowed = await hasPermission(
    user,
    PermissionResource.PERMISSION_TEMPLATE,
    PermissionLevel.MANAGE,
  );
  if (!allowed) {
    throw new ValidationError("无权管理权限模板");
  }
  return user;
}

type PermissionManagerReader = Pick<typeof prisma, "permissionTemplateMember">;

async function countPermissionTemplateManagers(tx: PermissionManagerReader = prisma) {
  const rows = await tx.permissionTemplateMember.findMany({
    where: {
      PermissionTemplate: {
        PermissionRule: {
          some: {
            resource: PermissionResource.PERMISSION_TEMPLATE,
            level: PermissionLevel.MANAGE,
          },
        },
      },
      User: { status: UserStatus.ACTIVE },
    },
    select: { userId: true },
  });
  return new Set(rows.map((row) => row.userId)).size;
}

async function assertHasPermissionTemplateManager(tx: PermissionManagerReader = prisma) {
  const count = await countPermissionTemplateManagers(tx);
  if (count === 0) {
    throw new ValidationError("至少保留一个拥有权限模板管理能力的用户");
  }
}

export async function getPermissionTemplates() {
  await assertCanManagePermissionTemplates();

  const [templates, users] = await Promise.all([
    prisma.permissionTemplate.findMany({
      orderBy: [{ isSystem: "desc" }, { sort: "asc" }, { createdAt: "asc" }],
      include: {
        PermissionTemplateMember: {
          orderBy: { createdAt: "asc" },
          include: {
            User: {
              select: {
                id: true,
                name: true,
                username: true,
                department: { select: { name: true } },
                status: true,
              },
            },
          },
        },
        PermissionRule: { orderBy: { resource: "asc" } },
      },
    }),
    prisma.user.findMany({
      where: { status: UserStatus.ACTIVE },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        username: true,
        department: { select: { name: true } },
      },
    }),
  ]);

  return {
    resourceGroups: PERMISSION_RESOURCE_GROUPS,
    users: users.map((user) => ({
      id: user.id,
      name: user.name,
      username: user.username,
      departmentName: user.department?.name ?? null,
    })),
    templates: templates.map((template) => ({
      id: template.id,
      key: template.key,
      name: template.name,
      description: template.description,
      isSystem: template.isSystem,
      sort: template.sort,
      members: template.PermissionTemplateMember.map((member) => ({
        id: member.id,
        userId: member.userId,
        name: member.User.name,
        username: member.User.username,
        departmentName: member.User.department?.name ?? null,
        status: member.User.status,
      })),
      rules: template.PermissionRule.map((rule) => ({
        id: rule.id,
        resource: rule.resource,
        level: rule.level,
        scope: rule.scope,
        actions: decodePermissionActions(rule.actions),
      })),
    })),
  };
}

export async function createPermissionTemplate(
  input: z.infer<typeof templateSchema>,
): Promise<ActionResult> {
  try {
    const user = await assertCanManagePermissionTemplates();
    const parsed = templateSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const maxSort = await prisma.permissionTemplate.aggregate({ _max: { sort: true } });
    const template = await prisma.permissionTemplate.create({
      data: {
        id: randomUUID(),
        name: parsed.data.name.trim(),
        description: parsed.data.description?.trim() || null,
        isSystem: false,
        sort: (maxSort._max.sort ?? 0) + 1,
        updatedAt: new Date(),
        PermissionRule: {
          create: Object.values(PermissionResource).map((resource) => ({
            id: randomUUID(),
            resource,
            level: PermissionLevel.NONE,
            scope: PermissionScope.NONE,
            updatedAt: new Date(),
          })),
        },
      },
    });

    await writeAuditLog({
      userId: user.id,
      resource: "PermissionTemplate",
      action: "create",
      recordId: template.id,
      after: template,
    });

    revalidatePath("/settings/permissions");
    return { success: true, message: "权限模板已创建" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function updatePermissionTemplate(
  input: z.infer<typeof updateTemplateSchema>,
): Promise<ActionResult> {
  try {
    const user = await assertCanManagePermissionTemplates();
    const parsed = updateTemplateSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const before = await prisma.permissionTemplate.findUniqueOrThrow({
      where: { id: parsed.data.id },
    });
    const template = await prisma.permissionTemplate.update({
      where: { id: parsed.data.id },
      data: {
        name: parsed.data.name.trim(),
        description: parsed.data.description?.trim() || null,
      },
    });

    await writeAuditLog({
      userId: user.id,
      resource: "PermissionTemplate",
      action: "update",
      recordId: template.id,
      before,
      after: template,
    });

    revalidatePath("/settings/permissions");
    return { success: true, message: "权限模板已更新" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function deletePermissionTemplate(id: string): Promise<ActionResult> {
  try {
    const user = await assertCanManagePermissionTemplates();
    const template = await prisma.permissionTemplate.findUniqueOrThrow({
      where: { id },
      include: { PermissionRule: true },
    });
    if (template.isSystem) {
      throw new ValidationError("系统默认模板不可删除");
    }

    await prisma.$transaction(async (tx) => {
      await tx.permissionTemplate.delete({ where: { id } });
      await assertHasPermissionTemplateManager(tx);
    });

    await writeAuditLog({
      userId: user.id,
      resource: "PermissionTemplate",
      action: "delete",
      recordId: id,
      before: template,
    });

    revalidatePath("/settings/permissions");
    return { success: true, message: "权限模板已删除" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function updatePermissionRules(
  input: z.infer<typeof updateRulesSchema>,
): Promise<ActionResult> {
  try {
    const user = await assertCanManagePermissionTemplates();
    const parsed = updateRulesSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const template = await prisma.permissionTemplate.findUniqueOrThrow({
      where: { id: parsed.data.templateId },
      include: { PermissionRule: true },
    });

    await prisma.$transaction(async (tx) => {
      for (const rule of parsed.data.rules) {
        await tx.permissionRule.upsert({
          where: {
            templateId_resource: {
              templateId: parsed.data.templateId,
              resource: rule.resource,
            },
          },
          update: {
            level: rule.level,
            scope: rule.level === PermissionLevel.NONE ? PermissionScope.NONE : rule.scope,
            actions: encodePermissionActions(rule.actions),
          },
          create: {
            id: randomUUID(),
            templateId: parsed.data.templateId,
            resource: rule.resource,
            level: rule.level,
            scope: rule.level === PermissionLevel.NONE ? PermissionScope.NONE : rule.scope,
            actions: encodePermissionActions(rule.actions),
            updatedAt: new Date(),
          },
        });
      }
      await assertHasPermissionTemplateManager(tx);
    });

    await writeAuditLog({
      userId: user.id,
      resource: "PermissionTemplate",
      action: "updateRules",
      recordId: parsed.data.templateId,
      before: template.PermissionRule,
      after: parsed.data.rules,
    });

    revalidatePath("/settings/permissions");
    return { success: true, message: "权限规则已保存" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function addTemplateMembers(
  input: z.infer<typeof membersSchema>,
): Promise<ActionResult> {
  try {
    const user = await assertCanManagePermissionTemplates();
    const parsed = membersSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const template = await prisma.permissionTemplate.findUniqueOrThrow({
      where: { id: parsed.data.templateId },
    });

    for (const userId of parsed.data.userIds) {
      await prisma.permissionTemplateMember.upsert({
        where: {
          templateId_userId: {
            templateId: parsed.data.templateId,
            userId,
          },
        },
        update: {},
        create: {
          id: randomUUID(),
          templateId: parsed.data.templateId,
          userId,
        },
      });
    }

    await writeAuditLog({
      userId: user.id,
      resource: "PermissionTemplate",
      action: "addMembers",
      recordId: parsed.data.templateId,
      before: template,
      after: { userIds: parsed.data.userIds },
    });

    revalidatePath("/settings/permissions");
    return { success: true, message: "成员已加入模板" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function removeTemplateMember(
  input: z.infer<typeof removeMemberSchema>,
): Promise<ActionResult> {
  try {
    const user = await assertCanManagePermissionTemplates();
    const parsed = removeMemberSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    await prisma.$transaction(async (tx) => {
      await tx.permissionTemplateMember.delete({
        where: {
          templateId_userId: {
            templateId: parsed.data.templateId,
            userId: parsed.data.userId,
          },
        },
      });
      await assertHasPermissionTemplateManager(tx);
    });

    await writeAuditLog({
      userId: user.id,
      resource: "PermissionTemplate",
      action: "removeMember",
      recordId: parsed.data.templateId,
      after: { userId: parsed.data.userId },
    });

    revalidatePath("/settings/permissions");
    return { success: true, message: "成员已移出模板" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}
