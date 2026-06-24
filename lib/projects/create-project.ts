import { PhaseStatus, ProjectStatus } from "@prisma/client";
import { ensureBusinessProjectStages } from "@/lib/business-project-stages";
import { getDefaultProjectRoleForCategory } from "@/lib/project-roles";
import { prisma } from "@/lib/prisma";

export async function nextProjectCode(year = new Date().getFullYear()) {
  const prefix = `P-${year}-`;
  const existing = await prisma.project.findMany({
    where: { code: { startsWith: prefix } },
    select: { code: true },
  });
  const maxSeq = existing.reduce((max, p) => {
    const seq = Number.parseInt(p.code?.slice(prefix.length) ?? "0", 10);
    return Number.isFinite(seq) ? Math.max(max, seq) : max;
  }, 0);
  return `${prefix}${String(maxSeq + 1).padStart(3, "0")}`;
}

export async function createProjectWithPhases(input: {
  name: string;
  description: string;
  leaderId: string;
  categoryId: string;
  customerId?: string | null;
}) {
  const category = await prisma.projectCategory.findUniqueOrThrow({
    where: { id: input.categoryId },
  });
  const templates = await prisma.phaseTemplate.findMany({
    where: { templateKey: category.templateKey },
    orderBy: { sort: "asc" },
  });
  const leaderRole = await getDefaultProjectRoleForCategory(input.categoryId);

  const year = new Date().getFullYear();
  const startDate = new Date(year, 0, 1);
  const endDate = new Date(year, 11, 31);
  const code = await nextProjectCode(year);

  const project = await prisma.project.create({
    data: {
      name: input.name,
      description: input.description,
      leaderId: input.leaderId,
      categoryId: input.categoryId,
      customerId:
        category.templateKey === "BUSINESS" ? input.customerId ?? null : null,
      code,
      status: ProjectStatus.ACTIVE,
      startDate,
      endDate,
      phases: {
        create:
          category.templateKey === "BUSINESS"
            ? []
            : templates.map((template) => ({
                phaseCode: template.phaseCode,
                phaseName: template.phaseName,
                startDate,
                endDate,
                status: PhaseStatus.NOT_STARTED,
              })),
      },
      members: {
        create: [{ userId: input.leaderId, projectRoleId: leaderRole.id }],
      },
    },
    include: {
      category: true,
      phases: { orderBy: { phaseCode: "asc" } },
      members: { include: { user: true, projectRole: true } },
    },
  });

  await ensureBusinessProjectStages(project.id);

  return prisma.project.findUniqueOrThrow({
    where: { id: project.id },
    include: {
      category: true,
      phases: { orderBy: { phaseCode: "asc" } },
      members: { include: { user: true, projectRole: true } },
    },
  });
}
