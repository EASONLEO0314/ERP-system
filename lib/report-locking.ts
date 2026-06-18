import { DailyReportItemSource, SystemRole } from "@prisma/client";
import { ValidationError } from "@/lib/errors";

type ReportCapacityInput = {
  standardDailyHours: number;
  lockedHours: number;
  approvedLeaveHours: number;
  manualCountableHours: number;
};

export type ReportCapacity = {
  standardDailyHours: number;
  occupiedHours: number;
  remainingManualHours: number;
  manualCountableHours: number;
  exceedsRemaining: boolean;
};

type ExistingReportItem = {
  id: string;
  projectId: string;
  workStatusId: string;
  hours: number;
  content: string;
  source: DailyReportItemSource;
  locked: boolean;
  lockedReason: string | null;
  sourceRef: string | null;
};

type IncomingReportItem = {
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

export type MergedReportItem = IncomingReportItem & {
  id?: string;
  source: DailyReportItemSource;
  locked: boolean;
  lockedReason: string | null;
  sourceRef: string | null;
};

function roundHours(value: number) {
  return Number(value.toFixed(1));
}

export function calculateReportCapacity(input: ReportCapacityInput): ReportCapacity {
  const standardDailyHours = Math.max(0, input.standardDailyHours || 8);
  const occupiedHours = roundHours(Math.max(0, input.lockedHours + input.approvedLeaveHours));
  const remainingManualHours = roundHours(Math.max(0, standardDailyHours - occupiedHours));
  const manualCountableHours = roundHours(Math.max(0, input.manualCountableHours));

  return {
    standardDailyHours,
    occupiedHours,
    remainingManualHours,
    manualCountableHours,
    exceedsRemaining: manualCountableHours > remainingManualHours,
  };
}

export function canActorEditLockedReportItems(input: {
  actorRole: SystemRole | keyof typeof SystemRole;
  actorUserId: string;
  ownerId: string;
}) {
  return input.actorRole === SystemRole.SUPER_ADMIN;
}

function assertLockedItemUnchanged(existing: ExistingReportItem, incoming: IncomingReportItem) {
  if (
    existing.projectId !== incoming.projectId ||
    existing.workStatusId !== incoming.workStatusId ||
    existing.hours !== incoming.hours ||
    existing.content !== incoming.content.trim()
  ) {
    throw new ValidationError("锁定日报明细不可修改，请联系 HR 或超级管理员处理");
  }
}

export function mergeReportItemsForLockedUpdate(input: {
  existingItems: ExistingReportItem[];
  incomingItems: IncomingReportItem[];
  canEditLocked: boolean;
}): MergedReportItem[] {
  const incomingById = new Map(input.incomingItems.filter((item) => item.id).map((item) => [item.id, item]));
  const lockedItems = input.existingItems.filter((item) => item.locked);
  const merged: MergedReportItem[] = [];

  for (const existing of lockedItems) {
    const incoming = incomingById.get(existing.id);
    if (incoming && !input.canEditLocked) {
      assertLockedItemUnchanged(existing, incoming);
    }
    if (input.canEditLocked && incoming) {
      merged.push({
        ...incoming,
        content: incoming.content.trim(),
        source: incoming.source ?? existing.source,
        locked: incoming.locked ?? existing.locked,
        lockedReason: incoming.lockedReason ?? existing.lockedReason,
        sourceRef: incoming.sourceRef ?? existing.sourceRef,
      });
    } else {
      merged.push(existing);
    }
  }

  for (const incoming of input.incomingItems) {
    if (incoming.id && lockedItems.some((item) => item.id === incoming.id)) {
      continue;
    }
    merged.push({
      ...incoming,
      content: incoming.content.trim(),
      source: input.canEditLocked ? incoming.source ?? DailyReportItemSource.MANUAL : DailyReportItemSource.MANUAL,
      locked: input.canEditLocked ? incoming.locked ?? false : false,
      lockedReason: input.canEditLocked ? incoming.lockedReason ?? null : null,
      sourceRef: input.canEditLocked ? incoming.sourceRef ?? null : null,
    });
  }

  return merged;
}
