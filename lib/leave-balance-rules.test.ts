import assert from "node:assert/strict";
import { LeaveType } from "@prisma/client";
import {
  calculateAnnualLeaveDaysFromRules,
  calculateBalanceFromLedger,
  calculateSickLeavePayPercentageFromSegments,
  splitPaidLeaveHours,
} from "./leave-balance-rules";

const annualRules = [
  {
    yearsOfServiceMin: 1,
    yearsOfServiceMax: 9.9,
    annualLeaveDays: 5,
    effectiveFrom: new Date("2026-01-01"),
    effectiveTo: null,
    enabled: true,
  },
  {
    yearsOfServiceMin: 10,
    yearsOfServiceMax: null,
    annualLeaveDays: 10,
    effectiveFrom: new Date("2026-01-01"),
    effectiveTo: null,
    enabled: true,
  },
];

assert.equal(calculateAnnualLeaveDaysFromRules(4, annualRules, new Date("2026-06-01")), 5);
assert.equal(calculateAnnualLeaveDaysFromRules(12, annualRules, new Date("2026-06-01")), 10);
assert.equal(calculateAnnualLeaveDaysFromRules(12, annualRules, new Date("2025-12-31")), 0);

assert.equal(
  calculateBalanceFromLedger({
    leaveType: LeaveType.ANNUAL_LEAVE,
    grants: [{ hours: 16, approvalStatus: "APPROVED" }],
    usages: [{ hours: 10, approvalStatus: "APPROVED" }],
  }),
  6,
);
assert.equal(
  calculateBalanceFromLedger({
    leaveType: LeaveType.SICK_LEAVE,
    grants: [{ hours: 16, approvalStatus: "APPROVED" }],
    usages: [{ hours: 10, approvalStatus: "APPROVED" }],
  }),
  0,
);

assert.deepEqual(splitPaidLeaveHours(12, 8), {
  paidHours: 8,
  unpaidHours: 4,
  remainingBalanceHours: 0,
});

assert.equal(
  calculateSickLeavePayPercentageFromSegments({
    previousSickLeaveDays: 2,
    currentSickLeaveHours: 24,
    standardDailyHours: 8,
    segments: [
      { startDay: 1, endDay: 3, payPercentage: 80 },
      { startDay: 4, endDay: null, payPercentage: 60 },
    ],
  }),
  66.67,
);

console.log("leave balance and rule tests passed");
