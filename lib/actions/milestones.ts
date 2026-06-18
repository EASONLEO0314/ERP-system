"use server";

import { revalidatePath } from "next/cache";
import { MilestoneStatus } from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { requireSessionUser } from "@/lib/auth";
import { getErrorMessage, NotFoundError, ValidationError } from "@/lib/errors";
import { assertCanEditProject } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { parseDateString } from "@/lib/dates";
import type { ActionResult } from "@/lib/actions/users";

const milestoneSchema = z.object({
  phaseId: z.string(),
  name: z.string().min(1, "请输入里程碑名称"),
  type: z.string().optional(),
  dueDate: z.string().optional(),
  status: z.nativeEnum(MilestoneStatus).optional(),
});

const milestoneUpdateSchema = milestoneSchema.extend({
  id: z.string(),
});

async function getPhaseProjectId(phaseId: string) {
  const phase = await prisma.projectPhase.findUnique({
    where: { id: phaseId },
    select: { projectId: true },
  });
  if (!phase) {
    throw new NotFoundError("阶段不存在");
  }
  return phase.projectId;
}

export async function createMilestone(
  input: z.infer<typeof milestoneSchema>,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    const parsed = milestoneSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const projectId = await getPhaseProjectId(parsed.data.phaseId);
    await assertCanEditProject(user, projectId);

    const milestone = await prisma.milestone.create({
      data: {
        phaseId: parsed.data.phaseId,
        name: parsed.data.name.trim(),
        type: parsed.data.type?.trim() || null,
        dueDate: parsed.data.dueDate ? parseDateString(parsed.data.dueDate) : null,
        status: parsed.data.status ?? MilestoneStatus.PENDING,
      },
    });

    await writeAuditLog({
      userId: user.id,
      resource: "Milestone",
      action: "create",
      recordId: milestone.id,
      after: milestone,
    });

    revalidatePath(`/projects/${projectId}`);
    return { success: true, message: "里程碑已添加" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function updateMilestone(
  input: z.infer<typeof milestoneUpdateSchema>,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    const existing = await prisma.milestone.findUnique({
      where: { id: input.id },
      include: { ProjectPhase: { select: { projectId: true } } },
    });
    if (!existing) {
      throw new NotFoundError("里程碑不存在");
    }

    await assertCanEditProject(user, existing.ProjectPhase.projectId);

    const parsed = milestoneUpdateSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const milestone = await prisma.milestone.update({
      where: { id: parsed.data.id },
      data: {
        name: parsed.data.name.trim(),
        type: parsed.data.type?.trim() || null,
        dueDate: parsed.data.dueDate ? parseDateString(parsed.data.dueDate) : null,
        status: parsed.data.status,
      },
    });

    await writeAuditLog({
      userId: user.id,
      resource: "Milestone",
      action: "update",
      recordId: milestone.id,
      before: existing,
      after: milestone,
    });

    revalidatePath(`/projects/${existing.ProjectPhase.projectId}`);
    return { success: true, message: "里程碑已更新" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function deleteMilestone(
  phaseId: string,
  milestoneId: string,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    const milestone = await prisma.milestone.findUnique({
      where: { id: milestoneId },
      include: { ProjectPhase: { select: { projectId: true } } },
    });
    if (!milestone || milestone.phaseId !== phaseId) {
      throw new NotFoundError("里程碑不存在");
    }

    await assertCanEditProject(user, milestone.ProjectPhase.projectId);
    await prisma.milestone.delete({ where: { id: milestoneId } });

    await writeAuditLog({
      userId: user.id,
      resource: "Milestone",
      action: "delete",
      recordId: milestoneId,
      before: milestone,
    });

    revalidatePath(`/projects/${milestone.ProjectPhase.projectId}`);
    return { success: true, message: "里程碑已删除" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}
