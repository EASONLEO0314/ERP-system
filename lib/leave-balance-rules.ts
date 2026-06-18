import { LeaveApprovalStatus, LeaveType } from "@prisma/client";

type AnnualLeaveRuleLike = {
  yearsOfServiceMin: number;
  yearsOfServiceMax: number | null;
  annualLeaveDays: number;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  enabled: boolean;
};

type LedgerRecordLike = {
  hours: number;
  approvalStatus: LeaveApprovalStatus | "APPROVED" | "PENDING" | "REJECTED" | "CANCELED";
};

type SickLeaveSegmentLike = {
  startDay: number;
  endDay: number | null;
  payPercentage: number;
};

export function roundLeaveHours(value: number): number {
  return Number(value.toFixed(1));
}

export function roundPayPercentage(value: number): number {
  return Number(value.toFixed(2));
}

export function isBalanceTrackedLeaveType(leaveType: LeaveType): boolean {
  return leaveType === LeaveType.ANNUAL_LEAVE || leaveType === LeaveType.COMPENSATORY_TIME;
}

export function calculateAnnualLeaveDaysFromRules(
  yearsOfService: number,
  rules: AnnualLeaveRuleLike[],
  effectiveDate: Date,
): number {
  const matched = rules
    .filter((rule) => {
      if (!rule.enabled) return false;
      if (rule.effectiveFrom > effectiveDate) return false;
      if (rule.effectiveTo && rule.effectiveTo < effectiveDate) return false;
      if (yearsOfService < rule.yearsOfServiceMin) return false;
      return rule.yearsOfServiceMax === null || yearsOfService <= rule.yearsOfServiceMax;
    })
    .sort((a, b) => b.yearsOfServiceMin - a.yearsOfServiceMin)[0];

  return matched?.annualLeaveDays ?? 0;
}

export function calculateBalanceFromLedger(input: {
  leaveType: LeaveType;
  grants: LedgerRecordLike[];
  usages: LedgerRecordLike[];
}): number {
  if (!isBalanceTrackedLeaveType(input.leaveType)) {
    return 0;
  }

  const approvedGrants = input.grants
    .filter((record) => record.approvalStatus === LeaveApprovalStatus.APPROVED)
    .reduce((total, record) => total + record.hours, 0);
  const approvedUsages = input.usages
    .filter((record) => record.approvalStatus === LeaveApprovalStatus.APPROVED)
    .reduce((total, record) => total + record.hours, 0);

  return roundLeaveHours(approvedGrants - approvedUsages);
}

export function splitPaidLeaveHours(requestedHours: number, balanceHours: number) {
  const paidHours = Math.min(Math.max(0, requestedHours), Math.max(0, balanceHours));
  const unpaidHours = Math.max(0, requestedHours - paidHours);

  return {
    paidHours: roundLeaveHours(paidHours),
    unpaidHours: roundLeaveHours(unpaidHours),
    remainingBalanceHours: roundLeaveHours(Math.max(0, balanceHours - paidHours)),
  };
}

export function calculateSickLeavePayPercentageFromSegments(input: {
  previousSickLeaveDays: number;
  currentSickLeaveHours: number;
  standardDailyHours: number;
  segments: SickLeaveSegmentLike[];
}): number {
  const standardDailyHours = input.standardDailyHours > 0 ? input.standardDailyHours : 8;
  const currentDays = input.currentSickLeaveHours / standardDailyHours;
  if (currentDays <= 0) return 0;

  const sortedSegments = [...input.segments].sort((a, b) => a.startDay - b.startDay);
  if (sortedSegments.length === 0) return 0;

  let weightedPercentage = 0;
  let remainingDays = currentDays;
  let dayCursor = input.previousSickLeaveDays + 1;

  while (remainingDays > 0) {
    const segment =
      sortedSegments.find((item) => {
        const endDay = item.endDay ?? Number.POSITIVE_INFINITY;
        return dayCursor >= item.startDay && dayCursor <= endDay;
      }) ?? sortedSegments[sortedSegments.length - 1];
    const segmentEndDay = segment.endDay ?? Number.POSITIVE_INFINITY;
    const daysInSegment = Math.min(remainingDays, segmentEndDay - dayCursor + 1);

    weightedPercentage += daysInSegment * segment.payPercentage;
    remainingDays -= daysInSegment;
    dayCursor += daysInSegment;
  }

  return roundPayPercentage(weightedPercentage / currentDays);
}
