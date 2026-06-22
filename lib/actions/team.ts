"use server";

import { revalidatePath } from "next/cache";
import { PermissionLevel, PermissionResource, PermissionScope, SystemRole, UserStatus } from "@prisma/client";
import { z } from "zod";
import { requireSessionUser } from "@/lib/auth";
import { eachDayInRange, formatDate, getWeekRange, isWorkday } from "@/lib/dates";
import { WORKDAYS } from "@/lib/config";
import { getErrorMessage, ForbiddenError, ValidationError } from "@/lib/errors";
import {
  assertCanManageUser,
  getAccessibleProjectIds,
  getDirectReportIds,
} from "@/lib/permissions";
import { getPermissionScope, hasPermission } from "@/lib/permission-service";
import { getDefaultProjectRoleForProject } from "@/lib/project-roles";
import { prisma } from "@/lib/prisma";
import type { ActionResult } from "@/lib/actions/users";

const updateDirectReportSchema = z.object({
  id: z.string(),
  name: z.string().min(1, "请输入姓名"),
  departmentId: z.string().optional().nullable(),
});

const assignProjectSchema = z.object({
  userId: z.string(),
  projectId: z.string(),
});

export type DirectReportRow = {
  id: string;
  username: string;
  name: string;
  departmentId: string | null;
  departmentName: string | null;
  status: UserStatus;
  active: boolean;
  jobLevel: { code: string; name: string } | null;
  projects: Array<{ id: string; name: string; projectRole: string }>;
  weekFillStatus: "complete" | "partial" | "none";
  weekHours: number;
};

async function getDefaultProjectRoleIdForProject(projectId: string) {
  return (await getDefaultProjectRoleForProject(projectId)).id;
}

export async function getDirectReports(): Promise<DirectReportRow[]> {
  const user = await requireSessionUser();

  const canReadTeam = await hasPermission(user, PermissionResource.TEAM, PermissionLevel.READ);
  if (!canReadTeam) {
    throw new ForbiddenError();
  }
  const teamScope = await getPermissionScope(user, PermissionResource.TEAM);

  const reportIds =
    teamScope === PermissionScope.ALL
      ? (
          await prisma.user.findMany({
            where: {
              status: UserStatus.ACTIVE,
              systemRole: { in: [SystemRole.MEMBER, SystemRole.SALES] },
            },
            select: { id: true },
          })
        ).map((u) => u.id)
      : await getDirectReportIds(user.id);

  if (reportIds.length === 0) {
    return [];
  }

  const { start, end } = getWeekRange();
  const workdays = eachDayInRange(start, end).filter((day) => isWorkday(day, WORKDAYS));

  const [reports, items] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: reportIds } },
      include: {
        department: { select: { id: true, name: true } },
        jobLevel: { select: { code: true, name: true } },
        memberships: {
          include: {
            project: { select: { id: true, name: true } },
            projectRole: { select: { name: true } },
          },
        },
      },
      orderBy: { name: "asc" },
    }),
    prisma.dailyReportItem.findMany({
      where: {
        workStatus: { countHours: true },
        report: { userId: { in: reportIds }, reportDate: { gte: start, lte: end } },
      },
      include: { report: { select: { userId: true, reportDate: true } } },
    }),
  ]);

  const hoursByUser = new Map<string, number>();
  const filledByUser = new Map<string, Set<string>>();

  for (const item of items) {
    hoursByUser.set(
      item.report.userId,
      (hoursByUser.get(item.report.userId) ?? 0) + item.hours,
    );
    const set = filledByUser.get(item.report.userId) ?? new Set<string>();
    set.add(formatDate(item.report.reportDate));
    filledByUser.set(item.report.userId, set);
  }

  const weekReports = await prisma.dailyReport.findMany({
    where: { userId: { in: reportIds }, reportDate: { gte: start, lte: end } },
    select: { userId: true, reportDate: true },
  });

  for (const report of weekReports) {
    const set = filledByUser.get(report.userId) ?? new Set<string>();
    set.add(formatDate(report.reportDate));
    filledByUser.set(report.userId, set);
  }

  return reports.map((member) => {
    const filledDays = filledByUser.get(member.id)?.size ?? 0;
    let weekFillStatus: DirectReportRow["weekFillStatus"] = "none";
    if (filledDays >= workdays.length) {
      weekFillStatus = "complete";
    } else if (filledDays > 0) {
      weekFillStatus = "partial";
    }

    return {
      id: member.id,
      username: member.username,
      name: member.name,
      departmentId: member.department?.id ?? null,
      departmentName: member.department?.name ?? null,
      status: member.status,
      active: member.status === UserStatus.ACTIVE,
      jobLevel: member.jobLevel,
      projects: member.memberships.map((m) => ({
        id: m.project.id,
        name: m.project.name,
        projectRole: m.projectRole.name,
      })),
      weekFillStatus,
      weekHours: Number((hoursByUser.get(member.id) ?? 0).toFixed(1)),
    };
  });
}

export async function updateDirectReport(
  input: z.infer<typeof updateDirectReportSchema>,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    const parsed = updateDirectReportSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    await assertCanManageUser(user, parsed.data.id);

    await prisma.user.update({
      where: { id: parsed.data.id },
      data: {
        name: parsed.data.name,
        departmentId: parsed.data.departmentId ?? null,
      },
    });

    revalidatePath("/team");
    revalidatePath("/users");
    return { success: true, message: "下属信息已更新" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function assignReportToProject(
  input: z.infer<typeof assignProjectSchema>,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    const parsed = assignProjectSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    await assertCanManageUser(user, parsed.data.userId);

    const projectIds = await getAccessibleProjectIds(user);
    if (!projectIds.includes(parsed.data.projectId)) {
      throw new ForbiddenError("无权管理该项目");
    }

    const existing = await prisma.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId: parsed.data.projectId,
          userId: parsed.data.userId,
        },
      },
    });

    if (existing) {
      throw new ValidationError("该成员已在项目中");
    }

    await prisma.projectMember.create({
      data: {
        projectId: parsed.data.projectId,
        userId: parsed.data.userId,
        projectRoleId: await getDefaultProjectRoleIdForProject(parsed.data.projectId),
      },
    });

    revalidatePath("/team");
    revalidatePath(`/projects/${parsed.data.projectId}`);
    return { success: true, message: "项目分配成功" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function removeReportFromProject(
  input: z.infer<typeof assignProjectSchema>,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    const parsed = assignProjectSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    await assertCanManageUser(user, parsed.data.userId);

    const projectIds = await getAccessibleProjectIds(user);
    if (!projectIds.includes(parsed.data.projectId)) {
      throw new ForbiddenError("无权管理该项目");
    }

    await prisma.projectMember.delete({
      where: {
        projectId_userId: {
          projectId: parsed.data.projectId,
          userId: parsed.data.userId,
        },
      },
    });

    revalidatePath("/team");
    revalidatePath(`/projects/${parsed.data.projectId}`);
    return { success: true, message: "已移除项目分配" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function getManageableProjectsForTeam() {
  const user = await requireSessionUser();
  const projectIds = await getAccessibleProjectIds(user);

  if (projectIds.length === 0) {
    return [];
  }

  return prisma.project.findMany({
    where: { id: { in: projectIds }, status: "ACTIVE" },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}

export async function getDepartmentsForTeam() {
  await requireSessionUser();
  return prisma.department.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}
