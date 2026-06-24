import assert from "node:assert/strict";
import { EmployeePayMode, EmployeeType, WeeklyWorkHourOverrideScope } from "@prisma/client";
import {
  calculateWeeklyOvertimeHours,
  resolveEffectiveWeeklyHours,
} from "./weekly-work-hours";

const weekStart = new Date("2026-06-15T00:00:00+08:00");
const employeePayRule = {
  id: "rule-1",
  source: "EMPLOYEE_RULE" as const,
  employeeType: EmployeeType.FULL_TIME,
  payMode: EmployeePayMode.FULL_TIME_WEEKLY_40H,
  standardDailyHours: 8,
  standardWeeklyHours: 40,
  effectiveFrom: "2026-01-01",
};

assert.deepEqual(
  resolveEffectiveWeeklyHours({
    weekStart,
    userOverride: {
      id: "user-override",
      scope: WeeklyWorkHourOverrideScope.USER,
      standardWeeklyHours: 32,
      reason: "personal schedule",
    },
    globalOverride: {
      id: "global-override",
      scope: WeeklyWorkHourOverrideScope.GLOBAL,
      standardWeeklyHours: 48,
      reason: "company schedule",
    },
    employeePayRule,
  }),
  {
    standardWeeklyHours: 32,
    source: "USER_OVERRIDE",
    reason: "personal schedule",
    overrideId: "user-override",
  },
);

assert.equal(
  resolveEffectiveWeeklyHours({
    weekStart,
    userOverride: null,
    globalOverride: {
      id: "global-override",
      scope: WeeklyWorkHourOverrideScope.GLOBAL,
      standardWeeklyHours: 48,
      reason: "company schedule",
    },
    employeePayRule,
  }).standardWeeklyHours,
  48,
);

assert.equal(
  resolveEffectiveWeeklyHours({
    weekStart,
    userOverride: null,
    globalOverride: null,
    employeePayRule,
  }).standardWeeklyHours,
  40,
);

assert.equal(calculateWeeklyOvertimeHours(40, 40), 0);
assert.equal(calculateWeeklyOvertimeHours(42, 40), 2);
assert.equal(calculateWeeklyOvertimeHours(36, 32), 4);
assert.equal(calculateWeeklyOvertimeHours(46, 48), 0);
assert.equal(calculateWeeklyOvertimeHours(38, 40), 0);

console.log("weekly work hours tests passed");
