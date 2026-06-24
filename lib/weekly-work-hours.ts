import {
  EmployeePayMode,
  EmployeeType,
  WeeklyWorkHourOverrideScope,
  type WeeklyWorkHourOverride,
} from "@prisma/client";
import { getWeekStartForDate } from "@/lib/dates";
import { getDefaultEmployeePayRule } from "@/lib/employee-pay-rules";
import { prisma } from "@/lib/prisma";

export type WeeklyHoursRuleSource =
  | "USER_OVERRIDE"
  | "GLOBAL_OVERRIDE"
  | "EMPLOYEE_PAY_RULE"
  | "DEFAULT";

export type WeeklyHoursRule = {
  standardWeeklyHours: number;
  source: WeeklyHoursRuleSource;
  reason: string | null;
  overrideId: string | null;
};

type OverrideInput = Pick<
  WeeklyWorkHourOverride,
  "id" | "scope" | "standardWeeklyHours" | "reason"
> | null;

type EmployeePayRuleInput = {
  id: string | null;
  source: "EMPLOYEE_RULE" | "DEFAULT";
  employeeType: EmployeeType;
  payMode: EmployeePayMode;
  standardDailyHours: number;
  standardWeeklyHours: number;
  effectiveFrom: string | null;
} | null;

function roundWeeklyHours(value: number) {
  return Number(value.toFixed(1));
}

export function calculateWeeklyOvertimeHours(
  actualWeeklyHours: number,
  standardWeeklyHours: number,
) {
  return Math.max(0, roundWeeklyHours(actualWeeklyHours - standardWeeklyHours));
}

export function resolveEffectiveWeeklyHours(input: {
  weekStart: Date;
  userOverride: OverrideInput;
  globalOverride: OverrideInput;
  employeePayRule: EmployeePayRuleInput;
}): WeeklyHoursRule {
  if (input.userOverride?.scope === WeeklyWorkHourOverrideScope.USER) {
    return {
      standardWeeklyHours: roundWeeklyHours(input.userOverride.standardWeeklyHours),
      source: "USER_OVERRIDE",
      reason: input.userOverride.reason,
      overrideId: input.userOverride.id,
    };
  }

  if (input.globalOverride?.scope === WeeklyWorkHourOverrideScope.GLOBAL) {
    return {
      standardWeeklyHours: roundWeeklyHours(input.globalOverride.standardWeeklyHours),
      source: "GLOBAL_OVERRIDE",
      reason: input.globalOverride.reason,
      overrideId: input.globalOverride.id,
    };
  }

  if (input.employeePayRule?.standardWeeklyHours && input.employeePayRule.standardWeeklyHours > 0) {
    return {
      standardWeeklyHours: roundWeeklyHours(input.employeePayRule.standardWeeklyHours),
      source: "EMPLOYEE_PAY_RULE",
      reason: input.employeePayRule.effectiveFrom,
      overrideId: input.employeePayRule.id,
    };
  }

  const defaultRule = getDefaultEmployeePayRule();
  return {
    standardWeeklyHours: roundWeeklyHours(defaultRule.standardWeeklyHours),
    source: "DEFAULT",
    reason: defaultRule.note,
    overrideId: null,
  };
}

export async function getEffectiveWeeklyHours(
  userId: string,
  weekStartInput: Date,
): Promise<WeeklyHoursRule> {
  const weekStart = getWeekStartForDate(weekStartInput);
  const [userOverride, globalOverride, employeePayRule] = await Promise.all([
    prisma.weeklyWorkHourOverride.findFirst({
      where: {
        scope: WeeklyWorkHourOverrideScope.USER,
        userId,
        weekStart,
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.weeklyWorkHourOverride.findFirst({
      where: {
        scope: WeeklyWorkHourOverrideScope.GLOBAL,
        weekStart,
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.employeePayRule.findFirst({
      where: {
        userId,
        enabled: true,
        effectiveFrom: { lte: weekStart },
      },
      orderBy: { effectiveFrom: "desc" },
    }),
  ]);

  return resolveEffectiveWeeklyHours({
    weekStart,
    userOverride,
    globalOverride,
    employeePayRule: employeePayRule
      ? {
          id: employeePayRule.id,
          source: "EMPLOYEE_RULE",
          employeeType: employeePayRule.employeeType,
          payMode: employeePayRule.payMode,
          standardDailyHours: employeePayRule.standardDailyHours,
          standardWeeklyHours: employeePayRule.standardWeeklyHours,
          effectiveFrom: employeePayRule.effectiveFrom.toISOString().slice(0, 10),
        }
      : null,
  });
}
