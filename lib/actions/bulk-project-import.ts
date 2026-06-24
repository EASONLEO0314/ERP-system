"use server";

import { PhaseStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { requireSessionUser } from "@/lib/auth";
import { getErrorMessage, ValidationError } from "@/lib/errors";
import {
  buildProjectImportPlan,
  mapImportStatus,
  parseImportCSV,
  parseImportDate,
  ProjectImportPlan,
  ProjectImportRow,
} from "@/lib/import-project-members";
import { hasPermission } from "@/lib/permission-service";
import { getDefaultProjectRoleForProject } from "@/lib/project-roles";
import { prisma } from "@/lib/prisma";
import { ensureBusinessProjectStages } from "@/lib/business-project-stages";
import type { ProjectData } from "@/lib/utils/project-data-parser";

export type BulkImportResult = {
  success: boolean;
  message: string;
  importedCount?: number;
  errorCount?: number;
  errors?: string[];
};

export type ProjectImportCommitResult = {
  success: boolean;
  message: string;
  importedCount: number;
  failedCount: number;
  skippedCount: number;
  newProjectCount: number;
  errors: string[];
};

type ImportContext = Awaited<ReturnType<typeof getImportContext>>;

const TEMPLATE_KEY_BY_CATEGORY: Record<string, string> = {
  业务: "BUSINESS",
  销售: "BUSINESS",
};

export async function previewProjectImport(rows: ProjectImportRow[]): Promise<ProjectImportPlan> {
  await assertCanImportProjects();
  return buildProjectImportPlan(rows, await getImportContext());
}

export async function confirmProjectImport(
  rows: ProjectImportRow[],
): Promise<ProjectImportCommitResult> {
  try {
    await assertCanImportProjects();

    const context = await getImportContext();
    const plan = buildProjectImportPlan(rows, context);
    const projectById = new Map(context.existingProjects.map((project) => [project.id, project]));
    const createdProjectIdsByKey = new Map<string, string>();
    const phaseKeys = new Set(
      context.existingPhases.map((phase) => `${phase.projectId}:${phase.phaseName}`),
    );
    const membershipKeys = new Set(
      context.existingMemberships.map((member) => `${member.projectId}:${member.userId}`),
    );

    let importedCount = 0;
    let newProjectCount = 0;
    const errors: string[] = plan.errors.map(
      (error) => `第 ${error.rowNumber} 行：${error.reason}`,
    );

    for (const item of plan.items) {
      if (item.status !== "importable") continue;

      try {
        const projectId = await resolveProjectId(
          item,
          projectById,
          createdProjectIdsByKey,
          context,
        );
        if (item.willCreateProject) newProjectCount++;
        const businessStageResult = await ensureBusinessProjectStages(projectId);
        const isBusinessProject = !businessStageResult.skipped;

        if (item.projectPhase && !isBusinessProject) {
          const key = `${projectId}:${item.projectPhase}`;
          if (!phaseKeys.has(key)) {
            await prisma.projectPhase.create({
              data: {
                projectId,
                phaseCode: item.subPhase || `P${phaseKeys.size + 1}`,
                phaseName: item.projectPhase,
                startDate: parseImportDate(item.startDate),
                endDate: parseImportDate(item.endDate),
                status: PhaseStatus.NOT_STARTED,
              },
            });
            phaseKeys.add(key);
          }
        }

        for (const userId of item.memberIds) {
          const key = `${projectId}:${userId}`;
          if (!membershipKeys.has(key)) {
            const defaultRole = await getDefaultProjectRoleForProject(projectId);
            await prisma.projectMember.create({
              data: {
                projectId,
                userId,
                projectRoleId: defaultRole.id,
              },
            });
            membershipKeys.add(key);
          }
        }

        importedCount++;
      } catch (error) {
        errors.push(`第 ${item.rowNumber} 行：${getErrorMessage(error)}`);
      }
    }

    revalidatePath("/projects");

    const failedCount = errors.length;
    const skippedCount = plan.summary.duplicateCount;
    return {
      success: failedCount === 0,
      message: `导入完成：成功 ${importedCount} 条，失败 ${failedCount} 条，跳过 ${skippedCount} 条，新建项目 ${newProjectCount} 个`,
      importedCount,
      failedCount,
      skippedCount,
      newProjectCount,
      errors,
    };
  } catch (error) {
    return {
      success: false,
      message: getErrorMessage(error),
      importedCount: 0,
      failedCount: rows.length,
      skippedCount: 0,
      newProjectCount: 0,
      errors: [getErrorMessage(error)],
    };
  }
}

export async function bulkImportProjects(
  projectDataList: ProjectData[],
  replaceAll = false,
): Promise<BulkImportResult> {
  if (replaceAll) {
    await assertCanImportProjects();
    await prisma.project.deleteMany();
  }

  const rows: ProjectImportRow[] = projectDataList.map((project, index) => ({
    rowNumber: index + 2,
    projectNumber: project.projectNumber,
    projectName: project.projectName,
    projectLeader: project.projectLeader,
    projectCategory: project.projectCategory,
    projectPhase: project.projectPhase,
    projectMembers: project.projectMembers
      ? project.projectMembers
          .split(/[,，、;；]/)
          .map((member) => member.trim())
          .filter(Boolean)
      : [],
    subPhase: project.subPhase,
    startDate: project.startDate,
    endDate: project.endDate,
    status: project.status,
  }));
  const result = await confirmProjectImport(rows);
  return {
    success: result.success,
    message: result.message,
    importedCount: result.importedCount,
    errorCount: result.failedCount,
    errors: result.errors,
  };
}

export async function parseCSVData(csvText: string): Promise<ProjectData[]> {
  return parseImportCSV(csvText).map((row) => ({
    projectNumber: row.projectNumber,
    projectName: row.projectName,
    projectLeader: row.projectLeader ?? "",
    projectCategory: row.projectCategory ?? "",
    projectPhase: row.projectPhase,
    projectMembers: row.projectMembers.join(","),
    subPhase: row.subPhase,
    startDate: row.startDate,
    endDate: row.endDate,
    status: row.status,
  }));
}

async function assertCanImportProjects() {
  const user = await requireSessionUser();
  const canManageProjects = await hasPermission(user, "PROJECT", "MANAGE");
  if (!canManageProjects) {
    throw new ValidationError("您没有权限批量导入项目");
  }
}

async function getImportContext() {
  const [existingProjects, existingUsers, existingMemberships, existingPhases] = await Promise.all([
    prisma.project.findMany({ select: { id: true, code: true, name: true } }),
    prisma.user.findMany({ select: { id: true, name: true } }),
    prisma.projectMember.findMany({ select: { projectId: true, userId: true } }),
    prisma.projectPhase.findMany({ select: { projectId: true, phaseName: true } }),
  ]);

  return {
    existingProjects,
    existingUsers,
    existingMemberships,
    existingPhases,
  };
}

async function resolveProjectId(
  item: ProjectImportPlan["items"][number],
  projectById: Map<string, ImportContext["existingProjects"][number]>,
  createdProjectIdsByKey: Map<string, string>,
  context: ImportContext,
) {
  if (item.projectId) return item.projectId;

  const existingCreatedId = createdProjectIdsByKey.get(item.projectKey);
  if (existingCreatedId) return existingCreatedId;

  if (!item.leaderId) {
    throw new ValidationError("新建项目缺少有效负责人");
  }

  const category = await getOrCreateCategory(item.projectCategory);
  const project = await prisma.project.create({
    data: {
      code: item.projectNumber || undefined,
      name: item.projectName,
      description: item.projectCategory ? `${item.projectCategory}项目` : null,
      leaderId: item.leaderId,
      categoryId: category.id,
      startDate: parseImportDate(item.startDate),
      endDate: parseImportDate(item.endDate),
      status: mapImportStatus(item.status),
    },
    select: { id: true, code: true, name: true },
  });

  projectById.set(project.id, project);
  context.existingProjects.push(project);
  createdProjectIdsByKey.set(item.projectKey, project.id);
  return project.id;
}

async function getOrCreateCategory(categoryName: string | undefined) {
  const name = categoryName?.trim() || "未分类";
  const existing = await prisma.projectCategory.findFirst({ where: { name } });
  if (existing) return existing;

  return prisma.projectCategory.create({
    data: {
      name,
      templateKey: TEMPLATE_KEY_BY_CATEGORY[name] ?? "DEFAULT",
    },
  });
}
