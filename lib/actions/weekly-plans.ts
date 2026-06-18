"use server";

import { revalidatePath } from "next/cache";
import { ProjectStatus, UserStatus } from "@prisma/client";
import { z } from "zod";
import { requireSessionUser } from "@/lib/auth";
import { formatWeekStart, getWeekStartForDate, parseDateString } from "@/lib/dates";
import { getErrorMessage, ValidationError } from "@/lib/errors";
import { canEditProject } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getFillableProjects } from "@/lib/actions/reports";

const planItemSchema = z.object({
  sort: z.number().int().min(0),
  focusNote: z.string().optional(),
});

const memberOverrideSchema = z.object({
  userId: z.string(),
  projectIds: z.array(z.string()),
  note: z.string().optional(),
});

const upsertWeeklyPlanSchema = z.object({
  projectId: z.string(),
  weekStart: z.string(),
  note: z.string().optional(),
  items: z.array(planItemSchema).min(1, "至少添加一条推进说明"),
  memberOverrides: z.array(memberOverrideSchema).optional(),
});

export type WeeklyPlanData = {
  id: string;
  projectId: string;
  weekStart: string;
  note: string | null;
  items: Array<{ id: string; sort: number; focusNote: string | null }>;
  memberOverrides: Array<{
    id: string;
    userId: string;
    userName: string;
    projectIds: string[];
    note: string | null;
  }>;
};

function parseProjectIds(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export async function getWeeklyPlan(
  projectId: string,
  weekStart: string,
): Promise<WeeklyPlanData | null> {
  await requireSessionUser();
  const weekStartDate = getWeekStartForDate(parseDateString(weekStart));

  const plan = await prisma.weeklyPlan.findUnique({
    where: {
      projectId_weekStart: { projectId, weekStart: weekStartDate },
    },
    include: {
      items: { orderBy: { sort: "asc" } },
      memberOverrides: {
        include: { user: { select: { id: true, name: true } } },
      },
    },
  });

  if (!plan) return null;

  return {
    id: plan.id,
    projectId: plan.projectId,
    weekStart: formatWeekStart(plan.weekStart),
    note: plan.note,
    items: plan.items.map((item) => ({
      id: item.id,
      sort: item.sort,
      focusNote: item.focusNote,
    })),
    memberOverrides: plan.memberOverrides.map((override) => ({
      id: override.id,
      userId: override.userId,
      userName: override.user.name,
      projectIds: parseProjectIds(override.projectIds),
      note: override.note,
    })),
  };
}

export async function upsertWeeklyPlan(
  input: z.infer<typeof upsertWeeklyPlanSchema>,
): Promise<{ success: boolean; message: string }> {
  try {
    const user = await requireSessionUser();
    const parsed = upsertWeeklyPlanSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const project = await prisma.project.findUniqueOrThrow({
      where: { id: parsed.data.projectId },
      select: { id: true, leaderId: true, status: true },
    });

    if (!(await canEditProject(user, project))) {
      throw new ValidationError("无权编辑该项目周计划");
    }

    const weekStartDate = getWeekStartForDate(parseDateString(parsed.data.weekStart));

    await prisma.$transaction(async (tx) => {
      const plan = await tx.weeklyPlan.upsert({
        where: {
          projectId_weekStart: {
            projectId: parsed.data.projectId,
            weekStart: weekStartDate,
          },
        },
        create: {
          projectId: parsed.data.projectId,
          weekStart: weekStartDate,
          note: parsed.data.note?.trim() || null,
          createdById: user.id,
        },
        update: {
          note: parsed.data.note?.trim() || null,
        },
      });

      await tx.weeklyPlanItem.deleteMany({ where: { weeklyPlanId: plan.id } });
      await tx.weeklyPlanItem.createMany({
        data: parsed.data.items.map((item) => ({
          weeklyPlanId: plan.id,
          sort: item.sort,
          focusNote: item.focusNote?.trim() || null,
        })),
      });

      await tx.weeklyPlanMemberOverride.deleteMany({ where: { weeklyPlanId: plan.id } });

      if (parsed.data.memberOverrides?.length) {
        await tx.weeklyPlanMemberOverride.createMany({
          data: parsed.data.memberOverrides.map((override) => ({
            weeklyPlanId: plan.id,
            userId: override.userId,
            projectIds: JSON.stringify(override.projectIds),
            note: override.note?.trim() || null,
          })),
        });
      }
    });

    revalidatePath(`/projects/${parsed.data.projectId}`);
    revalidatePath("/reports/new");
    return { success: true, message: "周计划已保存" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function getPlannedProjectIdsForUser(
  targetUserId: string,
  dateStr: string,
): Promise<string[]> {
  const sessionUser = await requireSessionUser();
  const fillable = await getFillableProjects(
    targetUserId === sessionUser.id ? undefined : targetUserId,
  );
  const fillableIds = new Set(fillable.map((p) => p.id));
  if (fillableIds.size === 0) return [];

  const weekStart = getWeekStartForDate(parseDateString(dateStr));

  const memberships = await prisma.projectMember.findMany({
    where: {
      userId: targetUserId,
      project: { status: ProjectStatus.ACTIVE },
    },
    select: { projectId: true },
  });

  const plannedIds = new Set<string>();

  const plans = await Promise.all(
    memberships.map(({ projectId }) =>
      prisma.weeklyPlan.findUnique({
        where: {
          projectId_weekStart: { projectId, weekStart },
        },
        include: {
          items: true,
          memberOverrides: { where: { userId: targetUserId } },
        },
      }),
    ),
  );

  for (const plan of plans) {
    if (!plan) continue;

    const override = plan.memberOverrides[0];
    if (override) {
      for (const id of parseProjectIds(override.projectIds)) {
        if (fillableIds.has(id)) plannedIds.add(id);
      }
    } else if (plan.note || plan.items.length > 0) {
      if (fillableIds.has(plan.projectId)) plannedIds.add(plan.projectId);
    }
  }

  return Array.from(plannedIds);
}

export async function getProjectMembersForPlan(projectId: string) {
  await requireSessionUser();
  const members = await prisma.projectMember.findMany({
    where: {
      projectId,
      user: { status: UserStatus.ACTIVE },
    },
    include: {
      user: { select: { id: true, name: true, department: { select: { name: true } } } },
    },
    orderBy: { user: { name: "asc" } },
  });

  return members.map((m) => ({
    id: m.user.id,
    name: m.user.name,
    departmentName: m.user.department?.name ?? null,
  }));
}

export async function getLeaderActiveProjectsForPlan() {
  const user = await requireSessionUser();
  const projects = await prisma.project.findMany({
    where: {
      status: ProjectStatus.ACTIVE,
      OR: [{ leaderId: user.id }, { members: { some: { userId: user.id } } }],
    },
    select: { id: true, name: true, code: true },
    orderBy: { name: "asc" },
  });
  return projects;
}
