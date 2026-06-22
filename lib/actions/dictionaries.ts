"use server";

import { revalidatePath } from "next/cache";
import { PermissionLevel, PermissionResource } from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { requireSessionUser } from "@/lib/auth";
import { ForbiddenError, getErrorMessage } from "@/lib/errors";
import { hasPermission } from "@/lib/permission-service";
import { prisma } from "@/lib/prisma";
import type { ActionResult } from "@/lib/actions/users";

const categorySchema = z.object({
  name: z.string().min(1),
  templateKey: z.enum(["BUSINESS", "RND"]),
});

const projectRoleSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  code: z.string().optional().nullable(),
  enabled: z.boolean().default(true),
  isDefault: z.boolean().default(false),
  sort: z.number().int().optional(),
  remark: z.string().optional().nullable(),
  categoryIds: z.array(z.string()).default([]),
  permissionTemplateIds: z.array(z.string()).default([]),
});

const jobLevelSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  sort: z.number().int().optional(),
});

const workStatusSchema = z.object({
  name: z.string().min(1),
  countHours: z.boolean(),
  sort: z.number().int().optional(),
});

async function assertCanManageDictionaries() {
  const user = await requireSessionUser();
  if (!(await hasPermission(user, PermissionResource.DICTIONARY, PermissionLevel.MANAGE))) {
    throw new ForbiddenError();
  }
  return user;
}

export async function getDictionaryData() {
  await assertCanManageDictionaries();

  const [categories, roles, permissionTemplates, jobLevels, workStatuses, phaseTemplates] =
    await Promise.all([
      prisma.projectCategory.findMany({ orderBy: { name: "asc" } }),
      prisma.projectRole.findMany({
        orderBy: { sort: "asc" },
        include: {
          ProjectRoleCategory: {
            orderBy: { sort: "asc" },
            select: { categoryId: true, isDefault: true },
          },
          ProjectRolePermissionTemplate: {
            select: { permissionTemplateId: true },
          },
        },
      }),
      prisma.permissionTemplate.findMany({
        orderBy: [{ isSystem: "desc" }, { sort: "asc" }, { name: "asc" }],
        select: { id: true, key: true, name: true },
      }),
      prisma.jobLevel.findMany({ orderBy: { sort: "asc" } }),
      prisma.workStatus.findMany({ orderBy: { sort: "asc" } }),
      prisma.phaseTemplate.findMany({
        orderBy: [{ templateKey: "asc" }, { sort: "asc" }],
      }),
    ]);

  return { categories, roles, permissionTemplates, jobLevels, workStatuses, phaseTemplates };
}

export async function upsertProjectCategory(
  input: z.infer<typeof categorySchema>,
): Promise<ActionResult> {
  try {
    const user = await assertCanManageDictionaries();
    const parsed = categorySchema.parse(input);
    const saved = await prisma.projectCategory.upsert({
      where: { name: parsed.name },
      create: parsed,
      update: { templateKey: parsed.templateKey },
    });
    await writeAuditLog({
      userId: user.id,
      resource: "ProjectCategory",
      action: "upsert",
      recordId: saved.id,
      after: saved,
    });
    revalidatePath("/settings/dictionaries");
    return { success: true, message: "项目分类已保存" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function upsertProjectRole(
  input: z.infer<typeof projectRoleSchema>,
): Promise<ActionResult> {
  try {
    const user = await assertCanManageDictionaries();
    const parsed = projectRoleSchema.parse(input);
    const name = parsed.name.trim();
    const code = parsed.code?.trim() || null;
    const remark = parsed.remark?.trim() || null;

    const saved = await prisma.$transaction(async (tx) => {
      const role = parsed.id
        ? await tx.projectRole.update({
            where: { id: parsed.id },
            data: {
              name,
              code,
              enabled: parsed.enabled,
              isDefault: parsed.isDefault,
              sort: parsed.sort ?? 0,
              remark,
            },
          })
        : await tx.projectRole.upsert({
            where: { name },
            create: {
              name,
              code,
              enabled: parsed.enabled,
              isDefault: parsed.isDefault,
              sort: parsed.sort ?? 0,
              remark,
            },
            update: {
              code,
              enabled: parsed.enabled,
              isDefault: parsed.isDefault,
              sort: parsed.sort ?? 0,
              remark,
            },
          });

      await tx.projectRoleCategory.deleteMany({ where: { projectRoleId: role.id } });
      await tx.projectRolePermissionTemplate.deleteMany({ where: { projectRoleId: role.id } });

      if (parsed.isDefault && parsed.categoryIds.length > 0) {
        await tx.projectRoleCategory.updateMany({
          where: { categoryId: { in: parsed.categoryIds } },
          data: { isDefault: false },
        });
      }

      if (parsed.categoryIds.length > 0) {
        await tx.projectRoleCategory.createMany({
          data: parsed.categoryIds.map((categoryId) => ({
            projectRoleId: role.id,
            categoryId,
            isDefault: parsed.isDefault,
            sort: parsed.sort ?? 0,
          })),
        });
      }

      if (parsed.permissionTemplateIds.length > 0) {
        await tx.projectRolePermissionTemplate.createMany({
          data: parsed.permissionTemplateIds.map((permissionTemplateId) => ({
            projectRoleId: role.id,
            permissionTemplateId,
          })),
        });
      }

      return role;
    });

    await writeAuditLog({
      userId: user.id,
      resource: "ProjectRole",
      action: "upsert",
      recordId: saved.id,
      after: {
        id: saved.id,
        name: saved.name,
        code: saved.code,
        enabled: saved.enabled,
        isDefault: saved.isDefault,
        categoryIds: parsed.categoryIds,
        permissionTemplateIds: parsed.permissionTemplateIds,
      },
    });

    revalidatePath("/settings/dictionaries");
    revalidatePath("/projects");
    return { success: true, message: "项目角色已保存" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function upsertJobLevel(
  input: z.infer<typeof jobLevelSchema>,
): Promise<ActionResult> {
  try {
    await assertCanManageDictionaries();
    const parsed = jobLevelSchema.parse(input);
    await prisma.jobLevel.upsert({
      where: { code: parsed.code },
      create: parsed,
      update: { name: parsed.name, sort: parsed.sort ?? 0 },
    });
    revalidatePath("/settings/dictionaries");
    return { success: true, message: "职级已保存" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function upsertWorkStatus(
  input: z.infer<typeof workStatusSchema>,
): Promise<ActionResult> {
  try {
    await assertCanManageDictionaries();
    const parsed = workStatusSchema.parse(input);
    await prisma.workStatus.upsert({
      where: { name: parsed.name },
      create: {
        name: parsed.name,
        countHours: parsed.countHours,
        sort: parsed.sort ?? 0,
      },
      update: {
        countHours: parsed.countHours,
        sort: parsed.sort ?? 0,
      },
    });
    revalidatePath("/settings/dictionaries");
    return { success: true, message: "工作状态已保存" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}
