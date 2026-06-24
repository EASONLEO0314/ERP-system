import { existsSync } from "node:fs";
import path from "node:path";
import xlsx from "xlsx";
import { PhaseStatus, ProjectStatus } from "@prisma/client";
import { prisma } from "../lib/prisma";

const SOURCE_FILE = "C:\\Users\\刘都羿男\\Downloads\\星使客户项目阶段责任与台账（更新版）.xlsx";
const SHEET_NAME = "阶段责任矩阵";
const TEMPLATE_KEY = "BUSINESS";

export type BusinessStageTemplateInput = {
  phaseCode: string;
  phaseName: string;
  sort: number;
  stageGoal: string;
  nextStageGoal: string;
  deliverables: string;
  arResponsibilities: string;
  collaborativeRoles: string;
  companyExperienceTemplate: string;
  companyExperienceNotes: string;
};

type ImportSummary = {
  sourceFile: string;
  templateCount: number;
  upsertedTemplateCount: number;
  businessProjectCount: number;
  createdProjectPhaseCount: number;
  updatedProjectPhaseCount: number;
  skippedNonBusinessProjectCount: number;
};

export function parseBusinessStageTemplateRows(rows: unknown[][]): BusinessStageTemplateInput[] {
  const headerRowIndex = rows.findIndex((row) => row.map(text).includes("阶段"));
  if (headerRowIndex < 0) {
    throw new Error("未找到阶段责任矩阵表头");
  }

  const headers = rows[headerRowIndex].map(text);
  const indexOf = (header: string) => {
    const index = headers.indexOf(header);
    if (index < 0) throw new Error(`缺少表头：${header}`);
    return index;
  };

  const codeIndex = indexOf("阶段");
  const nameIndex = indexOf("名称");
  const goalIndex = indexOf("阶段目标/需求清晰度");
  const nextGoalIndex = indexOf("进入下一阶段的目标");
  const deliverablesIndex = indexOf("阶段交付物");
  const arIndex = indexOf("A/R主责分工");
  const cIndex = indexOf("C协同角色");
  const experienceIndex = indexOf("公司经验：调用→新增沉淀");

  return rows
    .slice(headerRowIndex + 1)
    .map((row) => {
      const phaseCode = text(row[codeIndex]);
      return {
        phaseCode,
        phaseName: text(row[nameIndex]),
        sort: Number(phaseCode.replace(/^S/, "")),
        stageGoal: text(row[goalIndex]),
        nextStageGoal: text(row[nextGoalIndex]),
        deliverables: text(row[deliverablesIndex]),
        arResponsibilities: text(row[arIndex]),
        collaborativeRoles: text(row[cIndex]),
        companyExperienceTemplate: text(row[experienceIndex]),
        companyExperienceNotes: "",
      };
    })
    .filter((template) => /^S([1-9]|1[0-2])$/.test(template.phaseCode))
    .sort((a, b) => a.sort - b.sort);
}

export async function importBusinessProjectStages(sourceFile = SOURCE_FILE): Promise<ImportSummary> {
  if (!existsSync(sourceFile)) {
    throw new Error(`文件不存在：${sourceFile}`);
  }

  const workbook = xlsx.readFile(sourceFile);
  const worksheet = workbook.Sheets[SHEET_NAME];
  if (!worksheet) {
    throw new Error(`未找到 sheet：${SHEET_NAME}`);
  }

  const rows = xlsx.utils.sheet_to_json<unknown[]>(worksheet, { header: 1, defval: "" });
  const templates = parseBusinessStageTemplateRows(rows);
  if (templates.length !== 12) {
    throw new Error(`业务阶段模板数量应为 12，实际为 ${templates.length}`);
  }

  let upsertedTemplateCount = 0;
  let createdProjectPhaseCount = 0;
  let updatedProjectPhaseCount = 0;

  for (const template of templates) {
    await prisma.phaseTemplate.upsert({
      where: {
        templateKey_phaseCode: {
          templateKey: TEMPLATE_KEY,
          phaseCode: template.phaseCode,
        },
      },
      create: {
        templateKey: TEMPLATE_KEY,
        phaseCode: template.phaseCode,
        phaseName: template.phaseName,
        sort: template.sort,
        stageGoal: template.stageGoal,
        nextStageGoal: template.nextStageGoal,
        deliverables: template.deliverables,
        arResponsibilities: template.arResponsibilities,
        collaborativeRoles: template.collaborativeRoles,
        companyExperienceTemplate: template.companyExperienceTemplate,
      },
      update: {
        phaseName: template.phaseName,
        sort: template.sort,
        stageGoal: template.stageGoal,
        nextStageGoal: template.nextStageGoal,
        deliverables: template.deliverables,
        arResponsibilities: template.arResponsibilities,
        collaborativeRoles: template.collaborativeRoles,
        companyExperienceTemplate: template.companyExperienceTemplate,
      },
    });
    upsertedTemplateCount++;
  }

  const businessProjects = await prisma.project.findMany({
    where: {
      status: { not: ProjectStatus.ARCHIVED },
      category: { templateKey: TEMPLATE_KEY },
    },
    select: {
      id: true,
      phases: {
        where: { phaseCode: { in: templates.map((template) => template.phaseCode) } },
        select: {
          id: true,
          phaseCode: true,
          phaseName: true,
          stageGoal: true,
          nextStageGoal: true,
          deliverables: true,
          arResponsibilities: true,
          collaborativeRoles: true,
          companyExperienceNotes: true,
        },
      },
    },
  });

  const totalProjects = await prisma.project.count({ where: { status: { not: ProjectStatus.ARCHIVED } } });
  const templateByCode = new Map(templates.map((template) => [template.phaseCode, template]));

  for (const project of businessProjects) {
    const existingByCode = new Map(project.phases.map((phase) => [phase.phaseCode, phase]));
    const hasExistingBusinessStages = project.phases.length > 0;

    for (const template of templates) {
      const existing = existingByCode.get(template.phaseCode);
      if (!existing) {
        await prisma.projectPhase.create({
          data: {
            projectId: project.id,
            phaseCode: template.phaseCode,
            phaseName: template.phaseName,
            stageGoal: template.stageGoal,
            nextStageGoal: template.nextStageGoal,
            deliverables: template.deliverables,
            arResponsibilities: template.arResponsibilities,
            collaborativeRoles: template.collaborativeRoles,
            companyExperienceNotes: "",
            status:
              !hasExistingBusinessStages && template.phaseCode === "S1"
                ? PhaseStatus.IN_PROGRESS
                : PhaseStatus.NOT_STARTED,
          },
        });
        createdProjectPhaseCount++;
        continue;
      }

      const updateData = emptyFieldUpdates(existing, templateByCode.get(existing.phaseCode) ?? template);
      if (Object.keys(updateData).length > 0) {
        await prisma.projectPhase.update({
          where: { id: existing.id },
          data: updateData,
        });
        updatedProjectPhaseCount++;
      }
    }
  }

  return {
    sourceFile: path.normalize(sourceFile),
    templateCount: templates.length,
    upsertedTemplateCount,
    businessProjectCount: businessProjects.length,
    createdProjectPhaseCount,
    updatedProjectPhaseCount,
    skippedNonBusinessProjectCount: totalProjects - businessProjects.length,
  };
}

function emptyFieldUpdates(
  existing: {
    phaseName: string;
    stageGoal: string | null;
    nextStageGoal: string | null;
    deliverables: string | null;
    arResponsibilities: string | null;
    collaborativeRoles: string | null;
    companyExperienceNotes: string | null;
  },
  template: BusinessStageTemplateInput,
) {
  const data: Record<string, string> = {};
  if (!text(existing.phaseName)) data.phaseName = template.phaseName;
  if (!text(existing.stageGoal)) data.stageGoal = template.stageGoal;
  if (!text(existing.nextStageGoal)) data.nextStageGoal = template.nextStageGoal;
  if (!text(existing.deliverables)) data.deliverables = template.deliverables;
  if (!text(existing.arResponsibilities)) data.arResponsibilities = template.arResponsibilities;
  if (!text(existing.collaborativeRoles)) data.collaborativeRoles = template.collaborativeRoles;
  if (existing.companyExperienceNotes === null) data.companyExperienceNotes = "";
  return data;
}

function text(value: unknown) {
  return value === null || value === undefined ? "" : String(value).trim();
}

if (require.main === module) {
  importBusinessProjectStages()
    .then((summary) => {
      console.log(JSON.stringify(summary, null, 2));
    })
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
