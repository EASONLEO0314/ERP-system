import bcrypt from "bcrypt";
import {
  DailyReportItemSource,
  FeishuApprovalProcessStatus,
  LeaveApprovalStatus,
  LeaveRecordSource,
  LeaveType,
  Prisma,
  ProjectStatus,
  ReviewStatus,
  SystemRole,
  UserStatus,
} from "@prisma/client";
import { addDays, startOfDay } from "date-fns";
import { formatDate, getDayRange, getWeekStartForDate } from "@/lib/dates";
import { prisma } from "@/lib/prisma";

export type SyncedApproval = {
  type: string;
  instance_id: string;
  serial_number?: string | null;
  applicant_id?: string | null;
  applicant_name?: string | null;
  status?: string | null;
  detail?: unknown;
};

export type ApprovalBusinessProcess = {
  id: string;
  approvalType: string;
  sourceInstanceId: string;
  sourceSerialNumber: string | null;
  applicantId: string | null;
  matchedUserId: string | null;
  processStatus: FeishuApprovalProcessStatus;
  processError: string | null;
  processedAt: Date | null;
  linkedLeaveRecordId: string | null;
  linkedReportItemId: string | null;
  linkedBalanceLedgerId: string | null;
};

export type SyncedApprovalWithProcess<T extends SyncedApproval = SyncedApproval> = T & {
  businessProcess: ApprovalBusinessProcess | null;
};

const PROCESSABLE_APPROVAL_TYPES = new Set(["leave", "overtime"]);
const DEFAULT_IMPORTED_USER_PASSWORD = "123456";

const LEAVE_TYPE_ALIASES: Array<[LeaveType, string[]]> = [
  [LeaveType.ANNUAL_LEAVE, ["年假", "annual"]],
  [LeaveType.SICK_LEAVE, ["病假", "sick"]],
  [LeaveType.PERSONAL_LEAVE, ["事假", "personal"]],
  [LeaveType.COMPENSATORY_TIME, ["调休", "调休假", "comp"]],
];

function shouldTrackApproval(approval: SyncedApproval) {
  return PROCESSABLE_APPROVAL_TYPES.has(approval.type);
}

function toInputJsonValue(
  value: unknown,
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput {
  if (value === undefined || value === null) return Prisma.JsonNull;
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function getDetailString(detail: unknown, key: string): string | null {
  if (!detail || typeof detail !== "object") return null;
  const value = (detail as Record<string, unknown>)[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function getDetailNumber(detail: unknown, key: string): number | null {
  if (!detail || typeof detail !== "object") return null;
  const value = (detail as Record<string, unknown>)[key];
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function normalizeStatus(status?: string | null) {
  return (status ?? "").toUpperCase();
}

function isRevokedApprovalStatus(status?: string | null) {
  return ["REJECTED", "CANCELED", "CANCELLED", "REVOKED"].includes(
    normalizeStatus(status),
  );
}

function mapLeaveType(value: string | null): LeaveType {
  const source = (value ?? "").toLowerCase();
  for (const [leaveType, aliases] of LEAVE_TYPE_ALIASES) {
    if (aliases.some((alias) => source.includes(alias.toLowerCase()))) {
      return leaveType;
    }
  }
  throw new Error(`无法匹配请假类型：${value || "空"}`);
}

function normalizeLeaveHours(interval: number | null, unit: string | null) {
  if (!interval || interval <= 0) {
    throw new Error("请假时长缺失或无效");
  }
  const normalizedUnit = (unit ?? "").toLowerCase();
  if (normalizedUnit.includes("天") || normalizedUnit.includes("day")) {
    return interval * 8;
  }
  if (normalizedUnit.includes("半天")) {
    return interval * 4;
  }
  return interval;
}

export function normalizeFeishuLeaveApproval(approval: SyncedApproval) {
  if (approval.type !== "leave") {
    throw new Error("审批类型不是请假");
  }
  if (normalizeStatus(approval.status) !== "APPROVED") {
    throw new Error("请假审批未通过");
  }

  const startText = getDetailString(approval.detail, "date_start");
  const endText = getDetailString(approval.detail, "date_end");
  if (!startText || !endText) {
    throw new Error("请假开始或结束时间缺失");
  }

  const startTime = new Date(startText);
  const endTime = new Date(endText);
  if (Number.isNaN(startTime.getTime()) || Number.isNaN(endTime.getTime()) || endTime <= startTime) {
    throw new Error("请假时间无效");
  }

  const interval =
    getDetailNumber(approval.detail, "date_interval") ??
    getDetailNumber(approval.detail, "hours");

  return {
    leaveType: mapLeaveType(getDetailString(approval.detail, "leave_type")),
    startTime,
    endTime,
    hours: normalizeLeaveHours(interval, getDetailString(approval.detail, "unit")),
    reason: getDetailString(approval.detail, "reason"),
  };
}

export function splitLeaveHoursByDate(input: {
  startTime: Date;
  endTime: Date;
  hours: number;
}) {
  const result: Array<{ date: Date; hours: number }> = [];
  let remaining = Math.max(0, Number(input.hours.toFixed(1)));
  let current = startOfDay(input.startTime);
  const last = startOfDay(input.endTime);

  while (current <= last && remaining > 0) {
    const hours = Math.min(8, remaining);
    result.push({ date: current, hours });
    remaining = Number((remaining - hours).toFixed(1));
    current = addDays(current, 1);
  }

  return result;
}

function getDetailBoolean(detail: unknown, key: string): boolean | null {
  if (!detail || typeof detail !== "object") return null;
  const value = (detail as Record<string, unknown>)[key];
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "yes", "是", "转", "转调休", "1"].includes(normalized)) return true;
    if (["false", "no", "否", "不转", "0"].includes(normalized)) return false;
  }
  return null;
}

function normalizeOvertimeHours(approval: SyncedApproval) {
  const hours =
    getDetailNumber(approval.detail, "hours") ??
    getDetailNumber(approval.detail, "interval") ??
    getDetailNumber(approval.detail, "date_interval");
  if (!hours || hours <= 0) {
    throw new Error("加班时长缺失或无效");
  }

  const unit = getDetailString(approval.detail, "unit");
  if (unit && (unit.includes("天") || unit.toLowerCase().includes("day"))) {
    return hours * 8;
  }
  return hours;
}

export function normalizeFeishuOvertimeApproval(approval: SyncedApproval) {
  if (approval.type !== "overtime") {
    throw new Error("审批类型不是加班");
  }
  if (normalizeStatus(approval.status) !== "APPROVED") {
    throw new Error("加班审批未通过");
  }

  const startText = getDetailString(approval.detail, "date_start");
  const endText = getDetailString(approval.detail, "date_end");
  const startTime = startText ? new Date(startText) : null;
  const endTime = endText ? new Date(endText) : null;

  return {
    startTime:
      startTime && !Number.isNaN(startTime.getTime())
        ? startTime
        : new Date(),
    endTime:
      endTime && !Number.isNaN(endTime.getTime())
        ? endTime
        : null,
    hours: normalizeOvertimeHours(approval),
    reason: getDetailString(approval.detail, "reason"),
    convertToCompTime: getDetailBoolean(approval.detail, "convert_to_comp_time") ?? true,
  };
}

function toBusinessProcess(record: {
  id: string;
  approvalType: string;
  sourceInstanceId: string;
  sourceSerialNumber: string | null;
  applicantId: string | null;
  matchedUserId: string | null;
  processStatus: FeishuApprovalProcessStatus;
  processError: string | null;
  processedAt: Date | null;
  linkedLeaveRecordId: string | null;
  linkedReportItemId: string | null;
  linkedBalanceLedgerId: string | null;
}): ApprovalBusinessProcess {
  return {
    id: record.id,
    approvalType: record.approvalType,
    sourceInstanceId: record.sourceInstanceId,
    sourceSerialNumber: record.sourceSerialNumber,
    applicantId: record.applicantId,
    matchedUserId: record.matchedUserId,
    processStatus: record.processStatus,
    processError: record.processError,
    processedAt: record.processedAt,
    linkedLeaveRecordId: record.linkedLeaveRecordId,
    linkedReportItemId: record.linkedReportItemId,
    linkedBalanceLedgerId: record.linkedBalanceLedgerId,
  };
}

export async function ensureApprovalProcessRecord(
  approval: SyncedApproval,
  processStatus: FeishuApprovalProcessStatus = FeishuApprovalProcessStatus.PENDING,
) {
  if (!shouldTrackApproval(approval)) {
    return null;
  }

  const record = await prisma.feishuApprovalProcessRecord.upsert({
    where: { sourceInstanceId: approval.instance_id },
    create: {
      approvalType: approval.type,
      sourceInstanceId: approval.instance_id,
      sourceSerialNumber: approval.serial_number ?? null,
      applicantId: approval.applicant_id ?? null,
      processStatus,
      processError: null,
      rawDetailSnapshot: toInputJsonValue(approval.detail),
    },
    update: {
      approvalType: approval.type,
      sourceSerialNumber: approval.serial_number ?? null,
      applicantId: approval.applicant_id ?? null,
      processStatus,
      processError: null,
      rawDetailSnapshot: toInputJsonValue(approval.detail),
    },
  });

  return toBusinessProcess(record);
}

async function buildUniqueImportedUsername(name: string) {
  const base = name.trim() || "feishu-user";
  let username = base;
  let suffix = 1;
  while (await prisma.user.findUnique({ where: { username }, select: { id: true } })) {
    username = `${base}_${suffix}`;
    suffix += 1;
  }
  return username;
}

async function resolveApprovalUser(approval: SyncedApproval) {
  const applicantName = approval.applicant_name?.trim();
  if (!applicantName) {
    throw new Error("审批申请人姓名缺失，无法匹配 ERP 员工");
  }

  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ name: applicantName }, { username: applicantName }],
      status: UserStatus.ACTIVE,
    },
    select: { id: true },
  });
  if (existing) return existing.id;

  const created = await prisma.user.create({
    data: {
      username: await buildUniqueImportedUsername(applicantName),
      name: applicantName,
      systemRole: SystemRole.MEMBER,
      status: UserStatus.ACTIVE,
      passwordHash: await bcrypt.hash(DEFAULT_IMPORTED_USER_PASSWORD, 12),
    },
    select: { id: true },
  });

  return created.id;
}

async function getLeaveWorkStatusId() {
  const status = await prisma.workStatus.upsert({
    where: { name: "请假" },
    update: { countHours: false },
    create: { name: "请假", countHours: false, sort: 99 },
    select: { id: true },
  });
  return status.id;
}

async function findProjectForLockedLeaveItem(userId: string, reportId: string) {
  const existingItems = await prisma.dailyReportItem.findMany({
    where: { reportId },
    select: { projectId: true },
  });
  const usedProjectIds = existingItems.map((item) => item.projectId);

  const membershipProject = await prisma.project.findFirst({
    where: {
      status: ProjectStatus.ACTIVE,
      id: { notIn: usedProjectIds },
      members: { some: { userId } },
    },
    orderBy: { name: "asc" },
    select: { id: true },
  });
  if (membershipProject) return membershipProject.id;

  const fallbackProject = await prisma.project.findFirst({
    where: {
      status: ProjectStatus.ACTIVE,
      id: { notIn: usedProjectIds },
    },
    orderBy: { name: "asc" },
    select: { id: true },
  });
  if (fallbackProject) return fallbackProject.id;

  throw new Error("缺少可用于生成假勤日报明细的项目");
}

async function upsertLockedLeaveReportItems(input: {
  userId: string;
  sourceRef: string;
  leaveType: LeaveType;
  reason: string | null;
  days: Array<{ date: Date; hours: number }>;
}) {
  const workStatusId = await getLeaveWorkStatusId();
  const createdItemIds: string[] = [];

  for (const day of input.days) {
    const { start, end } = getDayRange(day.date);
    const report = await prisma.dailyReport.upsert({
      where: {
        userId_reportDate: {
          userId: input.userId,
          reportDate: start,
        },
      },
      update: {},
      create: {
        userId: input.userId,
        reportDate: start,
      },
      select: { id: true },
    });

    const existing = await prisma.dailyReportItem.findFirst({
      where: {
        sourceRef: input.sourceRef,
        report: {
          userId: input.userId,
          reportDate: { gte: start, lte: end },
        },
      },
      select: { id: true },
    });
    if (existing) {
      createdItemIds.push(existing.id);
      continue;
    }

    const projectId = await findProjectForLockedLeaveItem(input.userId, report.id);
    const item = await prisma.dailyReportItem.create({
      data: {
        reportId: report.id,
        projectId,
        workStatusId,
        hours: day.hours,
        content: input.reason || `飞书审批${input.leaveType}`,
        source: DailyReportItemSource.APPROVAL_GENERATED,
        locked: true,
        lockedReason: "飞书请假审批通过后自动生成",
        sourceRef: input.sourceRef,
      },
      select: { id: true },
    });
    createdItemIds.push(item.id);
  }

  return createdItemIds;
}

async function findClosedPayrollReason(userId: string, dates: Date[]) {
  const weekStarts = Array.from(
    new Set(dates.map((date) => formatDate(getWeekStartForDate(date)))),
  );
  if (weekStarts.length === 0) return null;

  const salarySnapshot = await prisma.salaryRecordSnapshot.findFirst({
    where: {
      userId,
      period: { in: weekStarts.map((weekStart) => `week:${weekStart}`) },
    },
    select: { id: true, period: true },
  });
  if (salarySnapshot) {
    return `审批已撤回/拒绝，但周期 ${salarySnapshot.period} 已进入薪资快照，请人工处理冲正`;
  }

  const weeklyReview = await prisma.weeklyHoursReview.findFirst({
    where: {
      userId,
      weekStart: {
        in: weekStarts.map((weekStart) => getWeekStartForDate(weekStart)),
      },
      OR: [
        { confirmedAt: { not: null } },
        { status: { in: [ReviewStatus.CONFIRMED, ReviewStatus.APPROVED] } },
      ],
    },
    select: { id: true, weekStart: true },
  });
  if (weeklyReview) {
    return `审批已撤回/拒绝，但 ${formatDate(weeklyReview.weekStart)} 周报已确认，请人工处理冲正`;
  }

  return null;
}

async function markApprovalProcessFailed(sourceInstanceId: string, processError: string) {
  const record = await prisma.feishuApprovalProcessRecord.update({
    where: { sourceInstanceId },
    data: {
      processStatus: FeishuApprovalProcessStatus.FAILED,
      processError,
      processedAt: new Date(),
    },
  });
  return toBusinessProcess(record);
}

async function markApprovalProcessRevoked(sourceInstanceId: string) {
  const record = await prisma.feishuApprovalProcessRecord.update({
    where: { sourceInstanceId },
    data: {
      processStatus: FeishuApprovalProcessStatus.REVOKED,
      processError: null,
      processedAt: new Date(),
      linkedLeaveRecordId: null,
      linkedReportItemId: null,
      linkedBalanceLedgerId: null,
    },
  });
  return toBusinessProcess(record);
}

async function revokeFeishuLeaveApproval(approval: SyncedApproval) {
  const leaveRecord = await prisma.leaveUsageRecord.findFirst({
    where: {
      source: LeaveRecordSource.FEISHU_APPROVAL,
      sourceRef: approval.instance_id,
    },
    select: { id: true, userId: true, startTime: true },
  });
  const reportItems = await prisma.dailyReportItem.findMany({
    where: {
      source: DailyReportItemSource.APPROVAL_GENERATED,
      sourceRef: approval.instance_id,
    },
    select: {
      id: true,
      report: { select: { userId: true, reportDate: true } },
    },
  });

  const userId = leaveRecord?.userId ?? reportItems[0]?.report.userId;
  if (!userId) {
    return markApprovalProcessRevoked(approval.instance_id);
  }

  const dates = [
    ...(leaveRecord ? [leaveRecord.startTime] : []),
    ...reportItems.map((item) => item.report.reportDate),
  ];
  const closedReason = await findClosedPayrollReason(userId, dates);
  if (closedReason) {
    return markApprovalProcessFailed(approval.instance_id, closedReason);
  }

  await prisma.$transaction(async (tx) => {
    await tx.leaveUsageRecord.updateMany({
      where: {
        source: LeaveRecordSource.FEISHU_APPROVAL,
        sourceRef: approval.instance_id,
      },
      data: { approvalStatus: LeaveApprovalStatus.CANCELED },
    });
    await tx.dailyReportItem.deleteMany({
      where: {
        source: DailyReportItemSource.APPROVAL_GENERATED,
        sourceRef: approval.instance_id,
      },
    });
    await tx.leaveUsageRecord.deleteMany({
      where: {
        source: LeaveRecordSource.FEISHU_APPROVAL,
        sourceRef: approval.instance_id,
      },
    });
  });

  return markApprovalProcessRevoked(approval.instance_id);
}

async function revokeFeishuOvertimeApproval(approval: SyncedApproval) {
  const grantRecord = await prisma.leaveGrantRecord.findFirst({
    where: {
      source: LeaveRecordSource.FEISHU_APPROVAL,
      sourceRef: approval.instance_id,
      leaveType: LeaveType.COMPENSATORY_TIME,
    },
    select: { id: true, userId: true, hours: true, effectiveAt: true },
  });
  if (!grantRecord) {
    return markApprovalProcessRevoked(approval.instance_id);
  }

  const closedReason = await findClosedPayrollReason(grantRecord.userId, [
    grantRecord.effectiveAt,
  ]);
  if (closedReason) {
    return markApprovalProcessFailed(approval.instance_id, closedReason);
  }

  const balance = await prisma.leaveBalance.findUnique({
    where: {
      userId_leaveType: {
        userId: grantRecord.userId,
        leaveType: LeaveType.COMPENSATORY_TIME,
      },
    },
    select: { balanceHours: true },
  });
  if (!balance || balance.balanceHours < grantRecord.hours) {
    return markApprovalProcessFailed(
      approval.instance_id,
      "调休余额不足以自动撤销该加班审批，请人工处理冲正",
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.leaveGrantRecord.updateMany({
      where: {
        source: LeaveRecordSource.FEISHU_APPROVAL,
        sourceRef: approval.instance_id,
        leaveType: LeaveType.COMPENSATORY_TIME,
      },
      data: { approvalStatus: LeaveApprovalStatus.CANCELED },
    });
    await tx.leaveGrantRecord.deleteMany({
      where: {
        source: LeaveRecordSource.FEISHU_APPROVAL,
        sourceRef: approval.instance_id,
        leaveType: LeaveType.COMPENSATORY_TIME,
      },
    });
    await tx.leaveBalance.update({
      where: {
        userId_leaveType: {
          userId: grantRecord.userId,
          leaveType: LeaveType.COMPENSATORY_TIME,
        },
      },
      data: {
        balanceHours: { decrement: grantRecord.hours },
      },
    });
  });

  return markApprovalProcessRevoked(approval.instance_id);
}

export async function processFeishuLeaveApproval(approval: SyncedApproval) {
  const baseRecord = await ensureApprovalProcessRecord(approval);
  if (!baseRecord) return null;

  if (isRevokedApprovalStatus(approval.status)) {
    return revokeFeishuLeaveApproval(approval);
  }
  const status = normalizeStatus(approval.status);
  if (status !== "APPROVED") {
    return baseRecord;
  }

  try {
    const normalized = normalizeFeishuLeaveApproval(approval);
    const userId = await resolveApprovalUser(approval);
    const existingLeave = await prisma.leaveUsageRecord.findFirst({
      where: {
        source: LeaveRecordSource.FEISHU_APPROVAL,
        sourceRef: approval.instance_id,
      },
      select: { id: true },
    });

    const leaveRecord =
      existingLeave ??
      (await prisma.leaveUsageRecord.create({
        data: {
          userId,
          leaveType: normalized.leaveType,
          startTime: normalized.startTime,
          endTime: normalized.endTime,
          hours: normalized.hours,
          source: LeaveRecordSource.FEISHU_APPROVAL,
          approvalStatus: LeaveApprovalStatus.APPROVED,
          sourceRef: approval.instance_id,
          note: normalized.reason,
        },
        select: { id: true },
      }));

    const itemIds = await upsertLockedLeaveReportItems({
      userId,
      sourceRef: approval.instance_id,
      leaveType: normalized.leaveType,
      reason: normalized.reason,
      days: splitLeaveHoursByDate({
        startTime: normalized.startTime,
        endTime: normalized.endTime,
        hours: normalized.hours,
      }),
    });

    const record = await prisma.feishuApprovalProcessRecord.update({
      where: { sourceInstanceId: approval.instance_id },
      data: {
        matchedUserId: userId,
        processStatus: FeishuApprovalProcessStatus.PROCESSED,
        processError: null,
        processedAt: new Date(),
        linkedLeaveRecordId: leaveRecord.id,
        linkedReportItemId: itemIds[0] ?? null,
      },
    });
    return toBusinessProcess(record);
  } catch (error) {
    const record = await prisma.feishuApprovalProcessRecord.update({
      where: { sourceInstanceId: approval.instance_id },
      data: {
        processStatus: FeishuApprovalProcessStatus.FAILED,
        processError: error instanceof Error ? error.message : "请假审批处理失败",
        processedAt: new Date(),
      },
    });
    return toBusinessProcess(record);
  }
}

export async function processFeishuOvertimeApproval(approval: SyncedApproval) {
  const baseRecord = await ensureApprovalProcessRecord(approval);
  if (!baseRecord) return null;

  if (isRevokedApprovalStatus(approval.status)) {
    return revokeFeishuOvertimeApproval(approval);
  }
  const status = normalizeStatus(approval.status);
  if (status !== "APPROVED") {
    return baseRecord;
  }

  try {
    const normalized = normalizeFeishuOvertimeApproval(approval);
    if (!normalized.convertToCompTime) {
      const record = await prisma.feishuApprovalProcessRecord.update({
        where: { sourceInstanceId: approval.instance_id },
        data: {
          processStatus: FeishuApprovalProcessStatus.IGNORED,
          processError: "加班审批未标记为转调休",
          processedAt: new Date(),
        },
      });
      return toBusinessProcess(record);
    }

    const userId = await resolveApprovalUser(approval);
    const existingGrant = await prisma.leaveGrantRecord.findFirst({
      where: {
        source: LeaveRecordSource.FEISHU_APPROVAL,
        sourceRef: approval.instance_id,
        leaveType: LeaveType.COMPENSATORY_TIME,
      },
      select: { id: true },
    });

    const grantRecord =
      existingGrant ??
      (await prisma.$transaction(async (tx) => {
        const created = await tx.leaveGrantRecord.create({
          data: {
            userId,
            leaveType: LeaveType.COMPENSATORY_TIME,
            hours: normalized.hours,
            source: LeaveRecordSource.FEISHU_APPROVAL,
            approvalStatus: LeaveApprovalStatus.APPROVED,
            sourceRef: approval.instance_id,
            note: normalized.reason,
            effectiveAt: normalized.startTime,
          },
          select: { id: true },
        });

        await tx.leaveBalance.upsert({
          where: {
            userId_leaveType: {
              userId,
              leaveType: LeaveType.COMPENSATORY_TIME,
            },
          },
          create: {
            userId,
            leaveType: LeaveType.COMPENSATORY_TIME,
            balanceHours: normalized.hours,
          },
          update: {
            balanceHours: { increment: normalized.hours },
          },
        });

        return created;
      }));

    const record = await prisma.feishuApprovalProcessRecord.update({
      where: { sourceInstanceId: approval.instance_id },
      data: {
        matchedUserId: userId,
        processStatus: FeishuApprovalProcessStatus.PROCESSED,
        processError: null,
        processedAt: new Date(),
        linkedBalanceLedgerId: grantRecord.id,
      },
    });
    return toBusinessProcess(record);
  } catch (error) {
    const record = await prisma.feishuApprovalProcessRecord.update({
      where: { sourceInstanceId: approval.instance_id },
      data: {
        processStatus: FeishuApprovalProcessStatus.FAILED,
        processError: error instanceof Error ? error.message : "加班审批处理失败",
        processedAt: new Date(),
      },
    });
    return toBusinessProcess(record);
  }
}

export async function processSyncedApprovals(approvals: SyncedApproval[]) {
  await Promise.all(
    approvals.map(async (approval) => {
      if (approval.type === "leave") {
        await processFeishuLeaveApproval(approval);
      } else if (approval.type === "overtime") {
        await processFeishuOvertimeApproval(approval);
      } else if (shouldTrackApproval(approval)) {
        await ensureApprovalProcessRecord(approval);
      }
    }),
  );
}

export async function mergeApprovalProcessRecords<T extends SyncedApproval>(
  approvals: T[],
): Promise<Array<SyncedApprovalWithProcess<T>>> {
  const sourceInstanceIds = approvals
    .map((approval) => approval.instance_id)
    .filter((value): value is string => Boolean(value));

  if (sourceInstanceIds.length === 0) {
    return approvals.map((approval) => ({
      ...approval,
      businessProcess: null,
    }));
  }

  const records = await prisma.feishuApprovalProcessRecord.findMany({
    where: { sourceInstanceId: { in: sourceInstanceIds } },
  });
  const recordBySourceId = new Map(
    records.map((record) => [record.sourceInstanceId, toBusinessProcess(record)]),
  );

  return approvals.map((approval) => ({
    ...approval,
    businessProcess: recordBySourceId.get(approval.instance_id) ?? null,
  }));
}
