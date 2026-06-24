/**
 * Replace project-management data from a CSV file without touching report data.
 *
 * Usage:
 *   npx tsx prisma/import-projects-from-csv.ts --file "C:\Users\...\日报系统_项目人员表.csv"
 *   npx tsx prisma/import-projects-from-csv.ts --dry-run
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PhaseStatus, PrismaClient, ProjectStatus } from "@prisma/client";
import {
  PROJECT_MANAGEMENT_SOURCE_FILE,
  parseProjectManagementCsv,
  type ProjectManagementSourceProject,
} from "../lib/project-management-source";
import { ensureBusinessProjectStages } from "../lib/business-project-stages";

const prisma = new PrismaClient();

const TEMPLATE_KEY_BY_CATEGORY: Record<string, string> = {
  业务: "BUSINESS",
  销售: "BUSINESS",
};

type ImportSummary = {
  sourceFile: string;
  sourceRows: number;
  sourceProjects: number;
  updatedProjects: number;
  createdProjects: number;
  skippedProjects: Array<{ projectName: string; reason: string }>;
  createdMemberships: number;
  skippedMembers: Array<{ projectName: string; memberName: string; reason: string }>;
  createdPhases: number;
  csvCategories: string[];
  retainedLegacyProjects: number;
};

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const filePath = getFilePath(args);

  if (!existsSync(filePath)) {
    throw new Error("找不到 CSV 文件：" + filePath);
  }

  const csvText = readFileSync(filePath, "utf8");
  const source = parseProjectManagementCsv(csvText);
  const summary: ImportSummary = {
    sourceFile: filePath,
    sourceRows: Math.max(0, csvText.split(/\r?\n/).filter((line) => line.trim()).length - 1),
    sourceProjects: source.projects.length,
    updatedProjects: 0,
    createdProjects: 0,
    skippedProjects: [],
    createdMemberships: 0,
    skippedMembers: [],
    createdPhases: 0,
    csvCategories: source.categoryNames,
    retainedLegacyProjects: 0,
  };

  const existingProjects = await prisma.project.findMany({
    select: { id: true, name: true, code: true },
  });
  const sourceProjectNames = new Set(source.projectNames);
  summary.retainedLegacyProjects = existingProjects.filter(
    (project) => !sourceProjectNames.has(project.name),
  ).length;

  if (dryRun) {
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  const defaultRole = await getRequiredProjectRole(["FDE", "产品工程师", "销售"]);
  const leaderRole = await getRequiredProjectRole(["解决方案负责人", "项目负责人", "FDE"]);
  const users = await prisma.user.findMany({ select: { id: true, name: true } });
  const userIdByName = new Map(users.map((user) => [user.name, user.id]));

  for (const categoryName of source.categoryNames) {
    await ensureCategory(categoryName);
  }

  for (const project of source.projects) {
    const leaderId = userIdByName.get(project.leaderName);
    if (!leaderId) {
      summary.skippedProjects.push({
        projectName: project.name,
        reason: "项目负责人不存在：" + project.leaderName,
      });
      continue;
    }

    const category = await ensureCategory(project.categoryName);
    const existing = await findExistingProject(project);
    const savedProject = existing
      ? await prisma.project.update({
          where: { id: existing.id },
          data: {
            code: project.code || null,
            name: project.name,
            description: null,
            leaderId,
            categoryId: category.id,
            startDate: parseImportDate(project.startDate),
            endDate: parseImportDate(project.endDate),
            status: mapImportStatus(project.status),
          },
          select: { id: true },
        })
      : await prisma.project.create({
          data: {
            code: project.code || undefined,
            name: project.name,
            description: null,
            leaderId,
            categoryId: category.id,
            startDate: parseImportDate(project.startDate),
            endDate: parseImportDate(project.endDate),
            status: mapImportStatus(project.status),
          },
          select: { id: true },
        });

    if (existing) summary.updatedProjects++;
    else summary.createdProjects++;

    if (category.templateKey === "BUSINESS") {
      const result = await ensureBusinessProjectStages(savedProject.id, prisma);
      summary.createdPhases += result.createdCount;
    } else {
      await replaceProjectPhases(savedProject.id, project, summary);
    }
    await replaceProjectMembers(
      savedProject.id,
      project,
      leaderId,
      leaderRole.id,
      defaultRole.id,
      userIdByName,
      summary,
    );
  }

  console.log(JSON.stringify(summary, null, 2));
}

function getFilePath(args: string[]) {
  const fileIndex = args.indexOf("--file");
  if (fileIndex >= 0) {
    const file = args[fileIndex + 1];
    if (!file) throw new Error("--file 需要指定 CSV 文件路径");
    return resolve(process.cwd(), file);
  }
  return PROJECT_MANAGEMENT_SOURCE_FILE;
}

async function findExistingProject(project: ProjectManagementSourceProject) {
  if (project.code) {
    const byCode = await prisma.project.findUnique({ where: { code: project.code } });
    if (byCode) return byCode;
  }
  return prisma.project.findFirst({ where: { name: project.name } });
}

async function ensureCategory(name: string) {
  const categoryName = name || "未分类";
  const existing = await prisma.projectCategory.findUnique({ where: { name: categoryName } });
  if (existing) return existing;

  return prisma.projectCategory.create({
    data: {
      name: categoryName,
      templateKey: TEMPLATE_KEY_BY_CATEGORY[categoryName] ?? "RND",
    },
  });
}

async function getRequiredProjectRole(names: string[]) {
  const role = await prisma.projectRole.findFirst({
    where: { name: { in: names } },
    orderBy: { sort: "asc" },
    select: { id: true, name: true },
  });
  if (!role) {
    throw new Error("缺少项目角色：" + names.join(" / "));
  }
  return role;
}

async function replaceProjectPhases(
  projectId: string,
  project: ProjectManagementSourceProject,
  summary: ImportSummary,
) {
  await prisma.projectPhase.deleteMany({ where: { projectId } });

  if (project.phases.length === 0) return;

  await prisma.projectPhase.createMany({
    data: project.phases.map((phaseName, index) => ({
      projectId,
      phaseCode: "P" + (index + 1),
      phaseName,
      startDate: parseImportDate(project.startDate),
      endDate: parseImportDate(project.endDate),
      status: PhaseStatus.NOT_STARTED,
    })),
  });
  summary.createdPhases += project.phases.length;
}

async function replaceProjectMembers(
  projectId: string,
  project: ProjectManagementSourceProject,
  leaderId: string,
  leaderRoleId: string,
  defaultRoleId: string,
  userIdByName: Map<string, string>,
  summary: ImportSummary,
) {
  await prisma.projectMember.deleteMany({ where: { projectId } });

  await prisma.projectMember.create({
    data: { projectId, userId: leaderId, projectRoleId: leaderRoleId },
  });
  summary.createdMemberships++;

  for (const memberName of project.members) {
    if (memberName === project.leaderName) continue;
    const userId = userIdByName.get(memberName);
    if (!userId) {
      summary.skippedMembers.push({
        projectName: project.name,
        memberName,
        reason: "项目人员不存在",
      });
      continue;
    }

    await prisma.projectMember.create({
      data: { projectId, userId, projectRoleId: defaultRoleId },
    });
    summary.createdMemberships++;
  }
}

function mapImportStatus(status: string | undefined): ProjectStatus {
  if (!status) return ProjectStatus.ACTIVE;
  const normalized = status.trim().toLowerCase();
  if (["暂停", "paused", "pause"].some((value) => normalized.includes(value))) {
    return ProjectStatus.PAUSED;
  }
  if (["归档", "完成", "archived", "archive", "done"].some((value) => normalized.includes(value))) {
    return ProjectStatus.ARCHIVED;
  }
  return ProjectStatus.ACTIVE;
}

function parseImportDate(value: string | undefined): Date | null {
  if (!value) return null;
  const normalized = value.trim();
  if (!normalized) return null;

  const excelSerial = Number(normalized);
  if (Number.isFinite(excelSerial) && excelSerial > 59) {
    return new Date(Date.UTC(1899, 11, 30 + excelSerial));
  }

  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
