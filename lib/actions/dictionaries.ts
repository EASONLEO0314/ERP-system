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

const simpleNameSchema = z.object({
  name: z.string().min(1),
  sort: z.number().int().optional(),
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

  const [categories, roles, jobLevels, workStatuses, phaseTemplates] = await Promise.all([
    prisma.projectCategory.findMany({ orderBy: { name: "asc" } }),
    prisma.projectRole.findMany({ orderBy: { sort: "asc" } }),
    prisma.jobLevel.findMany({ orderBy: { sort: "asc" } }),
    prisma.workStatus.findMany({ orderBy: { sort: "asc" } }),
    prisma.phaseTemplate.findMany({ orderBy: [{ templateKey: "asc" }, { sort: "asc" }] }),
  ]);

  return { categories, roles, jobLevels, workStatuses, phaseTemplates };
}

export async function upsertProjectCategory(input: z.infer<typeof categorySchema>): Promise<ActionResult> {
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

export async function upsertProjectRole(input: z.infer<typeof simpleNameSchema>): Promise<ActionResult> {
  try {
    await assertCanManageDictionaries();
    const parsed = simpleNameSchema.parse(input);
    await prisma.projectRole.upsert({
      where: { name: parsed.name },
      create: { name: parsed.name, sort: parsed.sort ?? 0 },
      update: { sort: parsed.sort ?? 0 },
    });
    revalidatePath("/settings/dictionaries");
    return { success: true, message: "项目角色已保存" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function upsertJobLevel(input: z.infer<typeof jobLevelSchema>): Promise<ActionResult> {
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

export async function upsertWorkStatus(input: z.infer<typeof workStatusSchema>): Promise<ActionResult> {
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
