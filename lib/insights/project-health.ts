import { MilestoneStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type ProjectHealthAlert = {
  level: "info" | "warning" | "danger";
  message: string;
};

export type ProjectHealthResult = {
  alerts: ProjectHealthAlert[];
  timePercent: number | null;
  budgetPercent: number | null;
};

export async function computeProjectHealth(projectId: string): Promise<ProjectHealthResult> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      phases: { include: { milestones: true } },
      memberNotes: { orderBy: { createdAt: "desc" }, take: 5 },
    },
  });

  if (!project) {
    return { alerts: [], timePercent: null, budgetPercent: null };
  }

  const usedHoursResult = await prisma.dailyReportItem.aggregate({
    where: { projectId, workStatus: { countHours: true } },
    _sum: { hours: true },
  });
  const usedHours = usedHoursResult._sum.hours ?? 0;

  let timePercent: number | null = null;
  if (project.startDate && project.endDate) {
    const total = project.endDate.getTime() - project.startDate.getTime();
    const elapsed = Date.now() - project.startDate.getTime();
    if (total > 0) {
      timePercent = Math.min(100, Math.max(0, Math.round((elapsed / total) * 100)));
    }
  }

  let budgetPercent: number | null = null;
  if (project.budgetHours && project.budgetHours > 0) {
    budgetPercent = Math.round((usedHours / project.budgetHours) * 100);
  }

  const alerts: ProjectHealthAlert[] = [];
  const now = new Date();

  if (budgetPercent !== null && budgetPercent > 100) {
    alerts.push({ level: "danger", message: "工时已超出预算" });
  } else if (budgetPercent !== null && budgetPercent > 85) {
    alerts.push({ level: "warning", message: "工时接近预算上限" });
  }

  if (timePercent !== null && budgetPercent !== null && budgetPercent > timePercent + 20) {
    alerts.push({ level: "warning", message: "预算消耗明显快于时间进度" });
  }

  for (const phase of project.phases) {
    for (const milestone of phase.milestones) {
      if (
        milestone.status === MilestoneStatus.PENDING &&
        milestone.dueDate &&
        milestone.dueDate < now
      ) {
        alerts.push({
          level: "warning",
          message: `里程碑「${milestone.name}」已逾期`,
        });
      }
    }
  }

  if (project.memberNotes.length > 0) {
    alerts.push({
      level: "info",
      message: `近期有 ${project.memberNotes.length} 条成员困难说明需关注`,
    });
  }

  return { alerts, timePercent, budgetPercent };
}
