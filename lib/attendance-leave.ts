import {
  LeaveApprovalStatus,
  LeaveRecordSource,
  LeaveType,
} from "@prisma/client";
import { z } from "zod";

export const LEAVE_TYPE_LABELS = {
  [LeaveType.ANNUAL_LEAVE]: "年假",
  [LeaveType.SICK_LEAVE]: "病假",
  [LeaveType.PERSONAL_LEAVE]: "事假",
  [LeaveType.COMPENSATORY_TIME]: "调休假",
} as const;

export const LEAVE_SOURCE_LABELS = {
  [LeaveRecordSource.MANUAL]: "手动录入",
  [LeaveRecordSource.FEISHU_APPROVAL]: "飞书审批",
  [LeaveRecordSource.SYSTEM_GENERATED]: "系统生成",
} as const;

export const LEAVE_APPROVAL_STATUS_LABELS = {
  [LeaveApprovalStatus.PENDING]: "待审批",
  [LeaveApprovalStatus.APPROVED]: "已通过",
  [LeaveApprovalStatus.REJECTED]: "已拒绝",
  [LeaveApprovalStatus.CANCELED]: "已取消",
} as const;

export const BALANCE_TRACKED_LEAVE_TYPES = [
  LeaveType.ANNUAL_LEAVE,
  LeaveType.COMPENSATORY_TIME,
] as const;

export type LeaveTypeKey = LeaveType;

export function isBalanceTrackedLeaveType(leaveType: LeaveTypeKey): boolean {
  return BALANCE_TRACKED_LEAVE_TYPES.includes(
    leaveType as (typeof BALANCE_TRACKED_LEAVE_TYPES)[number],
  );
}

export function normalizeLeaveHours(hours: number): number {
  return Number(hours.toFixed(1));
}

export function getApprovedBalanceDelta(input: {
  leaveType: LeaveTypeKey;
  hours: number;
  direction: "grant" | "usage";
}): number {
  if (!isBalanceTrackedLeaveType(input.leaveType)) {
    return 0;
  }

  const hours = normalizeLeaveHours(input.hours);
  return input.direction === "grant" ? hours : -hours;
}

export const leaveUsageInputSchema = z
  .object({
    userId: z.string().min(1, "请选择员工"),
    leaveType: z.nativeEnum(LeaveType),
    startTime: z.string().min(1, "请选择开始时间"),
    endTime: z.string().min(1, "请选择结束时间"),
    hours: z.number().positive("小时数必须大于 0"),
    source: z.nativeEnum(LeaveRecordSource),
    approvalStatus: z.nativeEnum(LeaveApprovalStatus),
    sourceRef: z.string().optional().nullable(),
    note: z.string().optional().nullable(),
  })
  .refine((data) => new Date(data.endTime) > new Date(data.startTime), {
    message: "结束时间必须晚于开始时间",
    path: ["endTime"],
  });

export const leaveGrantInputSchema = z.object({
  userId: z.string().min(1, "请选择员工"),
  leaveType: z.union([
    z.literal(LeaveType.ANNUAL_LEAVE),
    z.literal(LeaveType.COMPENSATORY_TIME),
  ]),
  hours: z.number().positive("小时数必须大于 0"),
  source: z.nativeEnum(LeaveRecordSource),
  approvalStatus: z.nativeEnum(LeaveApprovalStatus),
  sourceRef: z.string().optional().nullable(),
  note: z.string().optional().nullable(),
  effectiveAt: z.string().optional().nullable(),
});
