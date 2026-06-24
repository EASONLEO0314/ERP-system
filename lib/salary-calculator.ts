import { EmployeePayMode, EmployeeType } from "@prisma/client";
import { STANDARD_DAILY_HOURS } from "@/lib/config";
import {
  calculatePayrollForWeek,
  type PayrollCalculationResult,
} from "@/lib/payroll-calculation-service";

type SalaryRuleInput = {
  hourlyRatePercentage: number;
  annualLeavePayPercentage: number;
  sickLeavePayPercentage?: number;
  personalLeavePayPercentage: number;
  compTimePayPercentage: number;
  standardDailyHours: number;
};

function legacyEmployeePayRule(standardDailyHours: number) {
  return {
    id: null,
    source: "DEFAULT" as const,
    employeeType: EmployeeType.FULL_TIME,
    payMode: EmployeePayMode.FULL_TIME_DAILY_8H,
    standardDailyHours,
    standardWeeklyHours: 40,
    effectiveFrom: null,
  };
}

function legacyWeeklyHoursRule() {
  return {
    standardWeeklyHours: 40,
    source: "DEFAULT" as const,
    reason: "legacy salary calculator default",
    overrideId: null,
  };
}

function legacyRuleSnapshot(salaryRule: SalaryRuleInput, standardDailyHours: number) {
  return {
    employeePayRule: legacyEmployeePayRule(standardDailyHours),
    weeklyHoursRule: legacyWeeklyHoursRule(),
    salaryRuleId: null,
    salaryRuleEffectiveFrom: null,
    salaryRuleEffectiveTo: null,
    workPayPercentage: salaryRule.hourlyRatePercentage,
    annualLeavePayPercentage: salaryRule.annualLeavePayPercentage,
    sickLeavePayPercentage: salaryRule.sickLeavePayPercentage ?? 80,
    personalLeavePayPercentage: salaryRule.personalLeavePayPercentage,
    compTimePayPercentage: salaryRule.compTimePayPercentage,
  };
}

export type SalaryCalculationResult = PayrollCalculationResult;

function roundHours(value: number): number {
  return Number(value.toFixed(1));
}

function buildNonPayableLeaveReasons(params: {
  annualLeaveHours: number;
  sickLeaveHours: number;
  personalLeaveHours: number;
  compTimeHours: number;
  annualLeavePayPercentage: number;
  sickLeavePayPercentage: number;
  personalLeavePayPercentage: number;
  compTimePayPercentage: number;
  nonPayableAnnualLeaveHours?: number;
  nonPayableCompTimeHours?: number;
}) {
  const reasons: string[] = [];
  const annualHours =
    params.nonPayableAnnualLeaveHours ??
    (params.annualLeavePayPercentage <= 0 ? params.annualLeaveHours : 0);
  const compHours =
    params.nonPayableCompTimeHours ??
    (params.compTimePayPercentage <= 0 ? params.compTimeHours : 0);
  const sickUnpaidHours = roundHours(
    params.sickLeaveHours * Math.max(0, 1 - params.sickLeavePayPercentage / 100),
  );
  const personalUnpaidHours = roundHours(
    params.personalLeaveHours * Math.max(0, 1 - params.personalLeavePayPercentage / 100),
  );

  if (annualHours > 0) {
    reasons.push(`年假余额不足，${roundHours(annualHours)} 小时不计薪`);
  }
  if (sickUnpaidHours > 0) {
    reasons.push(
      `病假按 ${params.sickLeavePayPercentage}% 计薪，${sickUnpaidHours} 小时不计薪`,
    );
  }
  if (personalUnpaidHours > 0) {
    reasons.push(
      `事假 ${roundHours(params.personalLeaveHours)} 小时不计薪，计薪比例为 ${params.personalLeavePayPercentage}%`,
    );
  }
  if (compHours > 0) {
    reasons.push(`调休余额不足，${roundHours(compHours)} 小时不计薪`);
  }

  return {
    nonPayableAnnualLeaveHours: roundHours(annualHours),
    nonPayableCompTimeHours: roundHours(compHours),
    nonPayableLeaveReasons: reasons,
  };
}

export class SalaryCalculator {
  static calculateSalary(
    workHours: number,
    annualLeaveHours: number,
    sickLeaveHours: number,
    personalLeaveHours: number,
    compTimeHours: number,
    baseHourlyRateOrOvertimeHours: number,
    salaryRuleOrBaseHourlyRate: SalaryRuleInput | number,
    maybeSalaryRule?: SalaryRuleInput,
  ): SalaryCalculationResult {
    const overtimeHours = maybeSalaryRule ? baseHourlyRateOrOvertimeHours : 0;
    const baseHourlyRate = maybeSalaryRule
      ? Number(salaryRuleOrBaseHourlyRate)
      : baseHourlyRateOrOvertimeHours;
    const salaryRule = maybeSalaryRule ?? (salaryRuleOrBaseHourlyRate as SalaryRuleInput);
    const sickLeavePayPercentage = salaryRule.sickLeavePayPercentage ?? 80;
    const nonPayableLeave = buildNonPayableLeaveReasons({
      annualLeaveHours,
      sickLeaveHours,
      personalLeaveHours,
      compTimeHours,
      annualLeavePayPercentage: salaryRule.annualLeavePayPercentage,
      sickLeavePayPercentage,
      personalLeavePayPercentage: salaryRule.personalLeavePayPercentage,
      compTimePayPercentage: salaryRule.compTimePayPercentage,
    });

    const workPayValue = workHours * (salaryRule.hourlyRatePercentage / 100);
    const overtimePayValue = overtimeHours * (salaryRule.hourlyRatePercentage / 100);
    const annualLeavePayValue =
      annualLeaveHours * (salaryRule.annualLeavePayPercentage / 100);
    const sickLeavePayValue =
      sickLeaveHours * (sickLeavePayPercentage / 100);
    const personalLeavePayValue =
      personalLeaveHours * (salaryRule.personalLeavePayPercentage / 100);
    const compTimePayValue =
      compTimeHours * (salaryRule.compTimePayPercentage / 100);

    const salaryHours = Number(
      (
        workPayValue +
        overtimePayValue +
        annualLeavePayValue +
        sickLeavePayValue +
        personalLeavePayValue +
        compTimePayValue
      ).toFixed(1),
    );
    const salaryDays =
      salaryRule.standardDailyHours > 0
        ? Number((salaryHours / salaryRule.standardDailyHours).toFixed(2))
        : 0;

    return {
      workHours,
      annualLeaveHours,
      sickLeaveHours,
      personalLeaveHours,
      compTimeHours,
      overtimeHours,
      workPayPercentage: salaryRule.hourlyRatePercentage,
      annualLeavePayPercentage: salaryRule.annualLeavePayPercentage,
      sickLeavePayPercentage,
      personalLeavePayPercentage: salaryRule.personalLeavePayPercentage,
      compTimePayPercentage: salaryRule.compTimePayPercentage,
      salaryHours,
      salaryDays,
      standardDailyHours: salaryRule.standardDailyHours,
      standardWeeklyHours: 40,
      weeklyHoursRule: legacyWeeklyHoursRule(),
      netSalary: Number((salaryHours * baseHourlyRate).toFixed(2)),
      ruleEffectiveFrom: null,
      ruleEffectiveTo: null,
      employeePayRule: legacyEmployeePayRule(salaryRule.standardDailyHours),
      ruleSnapshot: legacyRuleSnapshot(salaryRule, salaryRule.standardDailyHours),
      sickLeaveTemplate: null,
      calculatedAt: new Date().toISOString(),
      ...nonPayableLeave,
    };
  }

  static calculateInternSalary(
    clockHours: number,
    leaveHours: number,
    standardDailyHours = STANDARD_DAILY_HOURS,
  ): SalaryCalculationResult {
    const safeStandardDailyHours =
      standardDailyHours > 0 ? standardDailyHours : STANDARD_DAILY_HOURS;
    const salaryHours = Math.max(0, Number((clockHours - leaveHours).toFixed(1)));
    const salaryDays = Number((salaryHours / safeStandardDailyHours).toFixed(2));
    const nonPayableLeaveReasons =
      leaveHours > 0 ? [`实习员工请假 ${roundHours(leaveHours)} 小时从有效打卡中扣除`] : [];

    return {
      workHours: clockHours,
      annualLeaveHours: 0,
      sickLeaveHours: 0,
      personalLeaveHours: leaveHours,
      compTimeHours: 0,
      overtimeHours: 0,
      workPayPercentage: 100,
      annualLeavePayPercentage: 0,
      sickLeavePayPercentage: 0,
      personalLeavePayPercentage: 0,
      compTimePayPercentage: 0,
      salaryHours,
      salaryDays,
      standardDailyHours: safeStandardDailyHours,
      standardWeeklyHours: 40,
      weeklyHoursRule: legacyWeeklyHoursRule(),
      netSalary: salaryHours,
      ruleEffectiveFrom: null,
      ruleEffectiveTo: null,
      employeePayRule: {
        id: null,
        source: "DEFAULT",
        employeeType: EmployeeType.INTERN,
        payMode: EmployeePayMode.INTERN_HOURLY,
        standardDailyHours: safeStandardDailyHours,
        standardWeeklyHours: 40,
        effectiveFrom: null,
      },
      ruleSnapshot: {
        employeePayRule: {
          id: null,
          source: "DEFAULT",
          employeeType: EmployeeType.INTERN,
          payMode: EmployeePayMode.INTERN_HOURLY,
          standardDailyHours: safeStandardDailyHours,
          standardWeeklyHours: 40,
          effectiveFrom: null,
        },
        weeklyHoursRule: legacyWeeklyHoursRule(),
        salaryRuleId: null,
        salaryRuleEffectiveFrom: null,
        salaryRuleEffectiveTo: null,
        workPayPercentage: 100,
        annualLeavePayPercentage: 0,
        sickLeavePayPercentage: 0,
        personalLeavePayPercentage: 0,
        compTimePayPercentage: 0,
        sickLeaveTemplate: null,
      },
      sickLeaveTemplate: null,
      calculatedAt: new Date().toISOString(),
      nonPayableAnnualLeaveHours: 0,
      nonPayableCompTimeHours: 0,
      nonPayableLeaveReasons,
    };
  }

  static async calculateSalaryForWeek(
    userId: string,
    weekStart: Date,
    weekEnd: Date,
  ): Promise<SalaryCalculationResult> {
    return calculatePayrollForWeek(userId, weekStart, weekEnd);
  }
}
