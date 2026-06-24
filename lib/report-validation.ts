import { DailyReportItemSource, WorkScheduleType } from "@prisma/client";
import { z } from "zod";
import { MAX_DAILY_HOURS, HOURS_WARNING_THRESHOLD, STANDARD_DAILY_HOURS } from "@/lib/config";
import { ValidationError } from "@/lib/errors";

export const reportItemInputSchema = z.object({
  id: z.string().optional(),
  projectId: z.string().min(1, "请选择项目"),
  workStatusId: z.string().min(1, "请选择工作状态"),
  hours: z.number(),
  content: z.string().min(1, "请填写工作内容"),
  source: z.nativeEnum(DailyReportItemSource).optional().default(DailyReportItemSource.MANUAL),
  locked: z.boolean().optional().default(false),
  lockedReason: z.string().optional().nullable(),
  sourceRef: z.string().optional().nullable(),
});

export const submitReportSchema = z.object({
  date: z.string().min(1, "请选择日期"),
  targetUserId: z.string().optional(),
  items: z.array(reportItemInputSchema).min(1, "至少添加一条明细"),
});

export const updateReportSchema = submitReportSchema.extend({
  id: z.string(),
});

export type ReportItemInput = {
  id?: string;
  projectId: string;
  workStatusId: string;
  hours: number;
  content: string;
  source?: DailyReportItemSource;
  locked?: boolean;
  lockedReason?: string | null;
  sourceRef?: string | null;
};

export function mapDbItemToInput(item: {
  id?: string;
  projectId: string;
  workStatusId: string;
  hours: number;
  content: string;
  source?: DailyReportItemSource;
  locked?: boolean;
  lockedReason?: string | null;
  sourceRef?: string | null;
}): ReportItemInput {
  return {
    id: item.id,
    projectId: item.projectId,
    workStatusId: item.workStatusId,
    hours: item.hours,
    content: item.content,
    source: item.source ?? DailyReportItemSource.MANUAL,
    locked: item.locked ?? false,
    lockedReason: item.lockedReason ?? null,
    sourceRef: item.sourceRef ?? null,
  };
}

export async function validateReportItems(
  items: ReportItemInput[],
  workStatusMap: Map<string, { countHours: boolean }>,
) {
  if (items.length === 0) {
    throw new ValidationError("至少添加一条明细");
  }

  const manualProjectIds = items
    .filter((item) => !item.locked)
    .map((item) => item.projectId);
  if (new Set(manualProjectIds).size !== manualProjectIds.length) {
    throw new ValidationError("同一份日报中不能重复选择同一项目");
  }

  let totalHours = 0;
  let countableHours = 0;

  for (const item of items) {
    const ws = workStatusMap.get(item.workStatusId);
    if (!ws) {
      throw new ValidationError("工作状态无效");
    }

    totalHours += item.hours;

    if (ws.countHours) {
      countableHours += item.hours;
      if (item.hours < 0.5) {
        throw new ValidationError("计工时明细至少 0.5 小时");
      }
    } else if (item.hours < 0) {
      throw new ValidationError("工时不能为负数");
    }

    if (item.hours % 0.5 !== 0) {
      throw new ValidationError("工时须为 0.5 的倍数");
    }
  }

  if (totalHours > MAX_DAILY_HOURS) {
    throw new ValidationError(`合计工时不能超过 ${MAX_DAILY_HOURS} 小时`);
  }

  return { totalHours, countableHours };
}

export function sumCountableHours(
  items: ReportItemInput[],
  workStatuses: Array<{ id: string; countHours: boolean }>,
): number {
  const map = new Map(workStatuses.map((ws) => [ws.id, ws.countHours]));
  return items.reduce((sum, item) => {
    if (map.get(item.workStatusId)) {
      return sum + item.hours;
    }
    return sum;
  }, 0);
}

export function needsHoursConfirmation(
  countableHours: number,
  scheduleType: WorkScheduleType,
  standardDailyHours = STANDARD_DAILY_HOURS,
): boolean {
  if (scheduleType === WorkScheduleType.FLEXIBLE) {
    return false;
  }
  return countableHours > standardDailyHours;
}

export function getHoursConfirmationMessage(
  countableHours: number,
  standardDailyHours = STANDARD_DAILY_HOURS,
): string {
  if (countableHours > standardDailyHours) {
    return `本日填写工时较高（${countableHours.toFixed(1)} 小时），请确认填写合理。加班认定将在周报确认时按周总工时判断。`;
  }
  return `本日计工时 ${countableHours.toFixed(1)} 小时，确认提交吗？`;

  if (countableHours > standardDailyHours) {
    return `今日计工时 ${countableHours.toFixed(1)} 小时，超过标准 ${standardDailyHours} 小时。超出部分需要走加班审批，确认提交吗？`;
  }
  return `今日计工时 ${countableHours.toFixed(1)} 小时，低于标准 ${standardDailyHours} 小时。确认提交吗？`;
}

export function getHoursWarning(totalHours: number) {
  if (totalHours > MAX_DAILY_HOURS) {
    return { level: "error" as const, message: `合计工时超过 ${MAX_DAILY_HOURS} 小时，无法提交` };
  }

  if (totalHours > HOURS_WARNING_THRESHOLD) {
    return {
      level: "warning" as const,
      message: `合计工时已超 ${HOURS_WARNING_THRESHOLD} 小时，请确认是否合理`,
    };
  }

  return null;
}

export function validateReportItemsClient(
  items: ReportItemInput[],
  workStatuses: Array<{ id: string; countHours: boolean }>,
): string | null {
  return validateReportItemsSync(items, workStatuses);
}

export function validateReportItemsSync(
  items: ReportItemInput[],
  workStatuses: Array<{ id: string; countHours: boolean }>,
): string | null {
  const map = new Map(workStatuses.map((ws) => [ws.id, { countHours: ws.countHours }]));
  try {
    if (items.length === 0) return "至少添加一条明细";
    const manualProjectIds = items.filter((item) => !item.locked).map((item) => item.projectId);
    if (new Set(manualProjectIds).size !== manualProjectIds.length) {
      return "同一份日报中不能重复选择同一项目";
    }
    let totalHours = 0;
    for (const item of items) {
      const ws = map.get(item.workStatusId);
      if (!ws) return "工作状态无效";
      totalHours += item.hours;
      if (ws.countHours && item.hours > 0 && item.hours < 0.5) {
        return "计工时明细至少 0.5 小时";
      }
      if (item.hours < 0) return "工时不能为负数";
      if (item.hours % 0.5 !== 0) return "工时须为 0.5 的倍数";
    }
    if (totalHours > MAX_DAILY_HOURS) {
      return `合计工时不能超过 ${MAX_DAILY_HOURS} 小时`;
    }
    return null;
  } catch {
    return "输入无效";
  }
}
