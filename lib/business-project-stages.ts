import { PhaseStatus, Prisma, PrismaClient, ProjectStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const BUSINESS_TEMPLATE_KEY = "BUSINESS";

type PrismaWriteClient = typeof prisma | PrismaClient | Prisma.TransactionClient;

export async function ensureBusinessProjectStages(
  projectId: string,
  client: PrismaWriteClient = prisma,
) {
  const project = await client.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      status: true,
      category: { select: { templateKey: true } },
      phases: {
        where: { phaseCode: { startsWith: "S" } },
        select: { phaseCode: true },
      },
    },
  });

  if (!project || project.status === ProjectStatus.ARCHIVED) {
    return { createdCount: 0, skipped: true };
  }
  if (project.category.templateKey !== BUSINESS_TEMPLATE_KEY) {
    return { createdCount: 0, skipped: true };
  }

  const templates = await client.phaseTemplate.findMany({
    where: {
      templateKey: "BUSINESS",
      phaseCode: { in: businessStageCodes() },
    },
    orderBy: { sort: "asc" },
  });

  const existingCodes = new Set(project.phases.map((phase) => phase.phaseCode));
  const missingTemplates = templates.filter((template) => !existingCodes.has(template.phaseCode));
  if (missingTemplates.length === 0) {
    return { createdCount: 0, skipped: false };
  }

  await client.projectPhase.createMany({
    data: missingTemplates.map((template) => ({
      projectId,
      phaseCode: template.phaseCode,
      phaseName: template.phaseName,
      stageGoal: template.stageGoal,
      nextStageGoal: template.nextStageGoal,
      deliverables: template.deliverables,
      arResponsibilities: template.arResponsibilities,
      collaborativeRoles: template.collaborativeRoles,
      companyExperienceNotes: "",
      status:
        template.phaseCode === "S1"
          ? PhaseStatus.IN_PROGRESS
          : PhaseStatus.NOT_STARTED,
    })),
    skipDuplicates: true,
  });

  return { createdCount: missingTemplates.length, skipped: false };
}

function businessStageCodes() {
  return Array.from({ length: 12 }, (_, index) => `S${index + 1}`);
}
