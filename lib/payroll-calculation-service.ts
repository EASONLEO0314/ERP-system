import { EmployeePayMode, EmployeeType, LeaveType, type Prisma } from "@prisma/client";
import { STANDARD_DAILY_HOURS } from "@/lib/config";
import { getDefaultEmployeePayRule } from "@/lib/employee-pay-rules";
import {
  calculateSickLeavePayPercentageFromSegments,
  splitPaidLeaveHours,
} from "@/lib/leave-balance-rules";
import { prisma } from "@/lib/prisma";
import { getEffectiveWeeklyHours, type WeeklyHoursRule } from "@/lib/weekly-work-hours";

export type EmployeePayRuleSnapshot = {
  id: string | null;
  source: "EMPLOYEE_RULE" | "DEFAULT";
  employeeType: EmployeeType;
  payMode: EmployeePayMode;
  standardDailyHours: number;
  standardWeeklyHours: number;
  effectiveFrom: string | null;
};

export type PayrollCalculationResult = {
  workHours: number;
  annualLeaveHours: number;
  sickLeaveHours: number;
  personalLeaveHours: number;
  compTimeHours: number;
  overtimeHours: number;
  workPayPercentage: number;
  annualLeavePayPercentage: number;
  sickLeavePayPercentage: number;
  personalLeavePayPercentage: number;
  compTimePayPercentage: number;
  salaryHours: number;
  salaryDays: number;
  standardDailyHours: number;
  standardWeeklyHours: number;
  weeklyHoursRule: WeeklyHoursRule;
  netSalary: number;
  ruleEffectiveFrom: string | null;
  ruleEffectiveTo: string | null;
  employeePayRule: EmployeePayRuleSnapshot;
  ruleSnapshot: Prisma.InputJsonObject;
  sickLeaveTemplate: SickLeaveTemplateSnapshot | null;
  calculatedAt: string;
  nonPayableAnnualLeaveHours: number;
  nonPayableCompTimeHours: number;
  nonPayableLeaveReasons: string[];
};

export type SickLeaveTemplateSnapshot = {
  id: string;
  name: string;
  effectiveFrom: string;
  effectiveTo: string | null;
};

type HoursInput = {
  workHours: number;
  annualLeaveHours: number;
  sickLeaveHours: number;
  personalLeaveHours: number;
  compTimeHours: number;
  overtimeHours: number;
};

type PaidHoursInput = {
  annualLeaveHours: number;
  compTimeHours: number;
};

type PayPercentagesInput = {
  work: number;
  annualLeave: number;
  sickLeave: number;
  personalLeave: number;
  compTime: number;
};

function roundHours(value: number): number {
  return Number(value.toFixed(1));
}

function roundDays(value: number): number {
  return Number(value.toFixed(2));
}

function toDateString(date: Date | null | undefined) {
  return date ? date.toISOString().slice(0, 10) : null;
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
    reasons.push(`病假按 ${params.sickLeavePayPercentage}% 计薪，${sickUnpaidHours} 小时不计薪`);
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

function buildRuleSnapshot(params: {
  employeePayRule: EmployeePayRuleSnapshot;
  payPercentages: PayPercentagesInput;
  salaryRuleId: string | null;
  ruleEffectiveFrom: string | null;
  ruleEffectiveTo: string | null;
  sickLeaveTemplate?: SickLeaveTemplateSnapshot | null;
  weeklyHoursRule?: WeeklyHoursRule | null;
}): Prisma.InputJsonObject {
  return {
    employeePayRule: params.employeePayRule,
    weeklyHoursRule: params.weeklyHoursRule ?? null,
    salaryRuleId: params.salaryRuleId,
    salaryRuleEffectiveFrom: params.ruleEffectiveFrom,
    salaryRuleEffectiveTo: params.ruleEffectiveTo,
    workPayPercentage: params.payPercentages.work,
    annualLeavePayPercentage: params.payPercentages.annualLeave,
    sickLeavePayPercentage: params.payPercentages.sickLeave,
    personalLeavePayPercentage: params.payPercentages.personalLeave,
    compTimePayPercentage: params.payPercentages.compTime,
    sickLeaveTemplate: params.sickLeaveTemplate ?? null,
  };
}

export const SUPPORTED_EMPLOYEE_PAY_MODES = [
  EmployeePayMode.FULL_TIME_DAILY_8H,
  EmployeePayMode.FULL_TIME_WEEKLY_40H,
  EmployeePayMode.INTERN_HOURLY,
  EmployeePayMode.PART_TIME_HOURLY,
];

export function calculatePayrollFromInputs(input: {
  hours: HoursInput;
  paidHours: PaidHoursInput;
  payPercentages: PayPercentagesInput;
  employeePayRule: EmployeePayRuleSnapshot;
  weeklyHoursRule?: WeeklyHoursRule;
  calculationTime?: string;
  salaryRuleId?: string | null;
  ruleEffectiveFrom?: string | null;
  ruleEffectiveTo?: string | null;
  sickLeaveTemplate?: SickLeaveTemplateSnapshot | null;
}): PayrollCalculationResult {
  const standardDailyHours =
    input.employeePayRule.standardDailyHours > 0
      ? input.employeePayRule.standardDailyHours
      : STANDARD_DAILY_HOURS;
  const calculatedAt = input.calculationTime ?? new Date().toISOString();
  const leaveHours =
    input.hours.annualLeaveHours +
    input.hours.sickLeaveHours +
    input.hours.personalLeaveHours +
    input.hours.compTimeHours;

  if (
    input.employeePayRule.employeeType === EmployeeType.INTERN ||
    input.employeePayRule.payMode === EmployeePayMode.INTERN_HOURLY
  ) {
    const clockHours = input.hours.workHours + leaveHours;
    const salaryHours = Math.max(0, roundHours(clockHours - leaveHours));
    const salaryDays = roundDays(salaryHours / standardDailyHours);
    const nonPayableLeaveReasons =
      leaveHours > 0
        ? [`实习员工请假 ${roundHours(leaveHours)} 小时从有效打卡小时中扣除`]
        : [];
    const payPercentages = {
      work: 100,
      annualLeave: 0,
      sickLeave: 0,
      personalLeave: 0,
      compTime: 0,
    };

    return {
      ...input.hours,
      workPayPercentage: payPercentages.work,
      annualLeavePayPercentage: payPercentages.annualLeave,
      sickLeavePayPercentage: payPercentages.sickLeave,
      personalLeavePayPercentage: payPercentages.personalLeave,
      compTimePayPercentage: payPercentages.compTime,
      salaryHours,
      salaryDays,
      standardDailyHours,
      standardWeeklyHours: input.weeklyHoursRule?.standardWeeklyHours ?? input.employeePayRule.standardWeeklyHours,
      weeklyHoursRule:
        input.weeklyHoursRule ?? {
          standardWeeklyHours: input.employeePayRule.standardWeeklyHours,
          source: "EMPLOYEE_PAY_RULE",
          reason: input.employeePayRule.effectiveFrom,
          overrideId: input.employeePayRule.id,
        },
      netSalary: salaryHours,
      ruleEffectiveFrom: input.ruleEffectiveFrom ?? null,
      ruleEffectiveTo: input.ruleEffectiveTo ?? null,
      employeePayRule: input.employeePayRule,
      ruleSnapshot: buildRuleSnapshot({
        employeePayRule: input.employeePayRule,
        payPercentages,
        weeklyHoursRule: input.weeklyHoursRule,
        salaryRuleId: input.salaryRuleId ?? null,
        ruleEffectiveFrom: input.ruleEffectiveFrom ?? null,
        ruleEffectiveTo: input.ruleEffectiveTo ?? null,
        sickLeaveTemplate: input.sickLeaveTemplate ?? null,
      }),
      sickLeaveTemplate: input.sickLeaveTemplate ?? null,
      calculatedAt,
      nonPayableAnnualLeaveHours: 0,
      nonPayableCompTimeHours: 0,
      nonPayableLeaveReasons,
    };
  }

  const nonPayableAnnualLeaveHours = roundHours(
    input.hours.annualLeaveHours - input.paidHours.annualLeaveHours,
  );
  const nonPayableCompTimeHours = roundHours(
    input.hours.compTimeHours - input.paidHours.compTimeHours,
  );
  const payableHours =
    input.hours.workHours * (input.payPercentages.work / 100) +
    input.hours.overtimeHours * (input.payPercentages.work / 100) +
    input.paidHours.annualLeaveHours * (input.payPercentages.annualLeave / 100) +
    input.hours.sickLeaveHours * (input.payPercentages.sickLeave / 100) +
    input.hours.personalLeaveHours * (input.payPercentages.personalLeave / 100) +
    input.paidHours.compTimeHours * (input.payPercentages.compTime / 100);
  const salaryHours = roundHours(payableHours);
  const salaryDays = roundDays(salaryHours / standardDailyHours);
  const nonPayableLeave = buildNonPayableLeaveReasons({
    annualLeaveHours: input.hours.annualLeaveHours,
    sickLeaveHours: input.hours.sickLeaveHours,
    personalLeaveHours: input.hours.personalLeaveHours,
    compTimeHours: input.hours.compTimeHours,
    annualLeavePayPercentage: input.payPercentages.annualLeave,
    sickLeavePayPercentage: input.payPercentages.sickLeave,
    personalLeavePayPercentage: input.payPercentages.personalLeave,
    compTimePayPercentage: input.payPercentages.compTime,
    nonPayableAnnualLeaveHours,
    nonPayableCompTimeHours,
  });

  return {
    ...input.hours,
    workPayPercentage: input.payPercentages.work,
    annualLeavePayPercentage: input.payPercentages.annualLeave,
      sickLeavePayPercentage: input.payPercentages.sickLeave,
    personalLeavePayPercentage: input.payPercentages.personalLeave,
    compTimePayPercentage: input.payPercentages.compTime,
    salaryHours,
    salaryDays,
    standardDailyHours,
    standardWeeklyHours: input.weeklyHoursRule?.standardWeeklyHours ?? input.employeePayRule.standardWeeklyHours,
    weeklyHoursRule:
      input.weeklyHoursRule ?? {
        standardWeeklyHours: input.employeePayRule.standardWeeklyHours,
        source: "EMPLOYEE_PAY_RULE",
        reason: input.employeePayRule.effectiveFrom,
        overrideId: input.employeePayRule.id,
      },
    netSalary: salaryHours,
    ruleEffectiveFrom: input.ruleEffectiveFrom ?? null,
    ruleEffectiveTo: input.ruleEffectiveTo ?? null,
    employeePayRule: input.employeePayRule,
    ruleSnapshot: buildRuleSnapshot({
      employeePayRule: input.employeePayRule,
      weeklyHoursRule: input.weeklyHoursRule,
      payPercentages: input.payPercentages,
      salaryRuleId: input.salaryRuleId ?? null,
      ruleEffectiveFrom: input.ruleEffectiveFrom ?? null,
      ruleEffectiveTo: input.ruleEffectiveTo ?? null,
      sickLeaveTemplate: input.sickLeaveTemplate ?? null,
    }),
    sickLeaveTemplate: input.sickLeaveTemplate ?? null,
    calculatedAt,
    ...nonPayableLeave,
  };
}

async function getEffectiveEmployeePayRule(
  userId: string,
  date: Date,
): Promise<EmployeePayRuleSnapshot> {
  const rule = await prisma.employeePayRule.findFirst({
    where: {
      userId,
      enabled: true,
      effectiveFrom: { lte: date },
    },
    orderBy: { effectiveFrom: "desc" },
  });

  if (rule) {
    return {
      id: rule.id,
      source: "EMPLOYEE_RULE",
      employeeType: rule.employeeType,
      payMode: rule.payMode,
      standardDailyHours: rule.standardDailyHours,
      standardWeeklyHours: rule.standardWeeklyHours,
      effectiveFrom: toDateString(rule.effectiveFrom),
    };
  }

  const defaultRule = getDefaultEmployeePayRule();
  return {
    id: null,
    source: "DEFAULT",
    employeeType: defaultRule.employeeType,
    payMode: defaultRule.payMode,
    standardDailyHours: defaultRule.standardDailyHours,
    standardWeeklyHours: defaultRule.standardWeeklyHours,
    effectiveFrom: null,
  };
}

async function getEffectiveSalaryRule(userId: string, date: Date) {
  return prisma.salaryRuleConfig.findFirst({
    where: {
      AND: [
        {
          OR: [{ userId }, { userId: null, projectId: null }],
        },
        { effectiveFrom: { lte: date } },
        {
          OR: [{ effectiveTo: null }, { effectiveTo: { gte: date } }],
        },
      ],
    },
    orderBy: [{ userId: "desc" }, { effectiveFrom: "desc" }],
  });
}

export async function getLeaveBalancesForPayroll(userId: string) {
  const [balances, user] = await Promise.all([
    prisma.leaveBalance.findMany({
      where: {
        userId,
        leaveType: { in: [LeaveType.ANNUAL_LEAVE, LeaveType.COMPENSATORY_TIME] },
      },
    }),
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        annualLeaveBalance: true,
        compTimeBalance: true,
      },
    }),
  ]);
  const annualLeaveBalance = balances.find(
    (balance) => balance.leaveType === LeaveType.ANNUAL_LEAVE,
  );
  const compTimeBalance = balances.find(
    (balance) => balance.leaveType === LeaveType.COMPENSATORY_TIME,
  );

  return {
    annualLeaveHours: Math.max(0, annualLeaveBalance?.balanceHours ?? user.annualLeaveBalance ?? 0),
    compTimeHours: Math.max(0, compTimeBalance?.balanceHours ?? user.compTimeBalance ?? 0),
  };
}

export async function getEffectiveSickLeaveTemplateForPayroll(date: Date) {
  return prisma.sickLeaveRuleTemplate.findFirst({
    where: {
      enabled: true,
      effectiveFrom: { lte: date },
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: date } }],
    },
    include: {
      segments: {
        orderBy: [{ sort: "asc" }, { startDay: "asc" }],
      },
    },
    orderBy: { effectiveFrom: "desc" },
  });
}

async function getPreviousSickLeaveDays(input: {
  userId: string;
  periodStart: Date;
  standardDailyHours: number;
}) {
  const records = await prisma.leaveUsageRecord.findMany({
    where: {
      userId: input.userId,
      leaveType: LeaveType.SICK_LEAVE,
      approvalStatus: "APPROVED",
      startTime: {
        gte: new Date(input.periodStart.getFullYear(), 0, 1),
        lt: input.periodStart,
      },
    },
    select: { hours: true },
  });
  const hours = records.reduce((total, record) => total + record.hours, 0);
  return hours / input.standardDailyHours;
}

export async function calculatePayrollForPeriod(
  userId: string,
  periodStart: Date,
  periodEnd: Date,
): Promise<PayrollCalculationResult> {
  const [leaveBalances, employeePayRule, salaryRuleConfig, sickLeaveTemplate] = await Promise.all([
    getLeaveBalancesForPayroll(userId),
    getEffectiveEmployeePayRule(userId, periodStart),
    getEffectiveSalaryRule(userId, periodStart),
    getEffectiveSickLeaveTemplateForPayroll(periodStart),
  ]);
  const weeklyHoursRule = await getEffectiveWeeklyHours(userId, periodStart);
  const standardDailyHours =
    employeePayRule.standardDailyHours > 0 ? employeePayRule.standardDailyHours : STANDARD_DAILY_HOURS;
  const previousSickLeaveDays = await getPreviousSickLeaveDays({
    userId,
    periodStart,
    standardDailyHours,
  });
  const sickLeaveTemplateSnapshot = sickLeaveTemplate
    ? {
        id: sickLeaveTemplate.id,
        name: sickLeaveTemplate.name,
        effectiveFrom: toDateString(sickLeaveTemplate.effectiveFrom) ?? "",
        effectiveTo: toDateString(sickLeaveTemplate.effectiveTo),
      }
    : null;

  const payPercentages: PayPercentagesInput = {
    work: salaryRuleConfig?.hourlyRatePercentage ?? 100,
    annualLeave: salaryRuleConfig?.annualLeavePayPercentage ?? 100,
    sickLeave: sickLeaveTemplate
      ? calculateSickLeavePayPercentageFromSegments({
          previousSickLeaveDays,
          currentSickLeaveHours: 0,
          standardDailyHours,
          segments: sickLeaveTemplate.segments.map((segment) => ({
            startDay: segment.startDay,
            endDay: segment.endDay,
            payPercentage: segment.payPercentage,
          })),
        })
      : 0,
    personalLeave: salaryRuleConfig?.personalLeavePayPercentage ?? 0,
    compTime: salaryRuleConfig?.compTimePayPercentage ?? 100,
  };
  const ruleEffectiveFrom = toDateString(salaryRuleConfig?.effectiveFrom);
  const ruleEffectiveTo = toDateString(salaryRuleConfig?.effectiveTo);

  const [dailyReports, leaveRecords] = await Promise.all([
    prisma.dailyReport.findMany({
      where: {
        userId,
        reportDate: { gte: periodStart, lte: periodEnd },
      },
      include: {
        items: {
          include: {
            workStatus: true,
          },
        },
      },
    }),
    prisma.leaveUsageRecord.findMany({
      where: {
        userId,
        startTime: { lte: periodEnd },
        endTime: { gte: periodStart },
        approvalStatus: "APPROVED",
      },
    }),
  ]);

  const hours: HoursInput = {
    workHours: 0,
    annualLeaveHours: 0,
    sickLeaveHours: 0,
    personalLeaveHours: 0,
    compTimeHours: 0,
    overtimeHours: 0,
  };
  const paidHours: PaidHoursInput = {
    annualLeaveHours: 0,
    compTimeHours: 0,
  };
  let remainingAnnualLeaveBalance = leaveBalances.annualLeaveHours;
  let remainingCompTimeBalance = leaveBalances.compTimeHours;

  for (const report of dailyReports) {
    for (const item of report.items) {
      if (item.workStatus.countHours) {
        hours.workHours += item.hours;
      }
    }
  }

  for (const record of leaveRecords) {
    switch (record.leaveType) {
      case LeaveType.ANNUAL_LEAVE:
        hours.annualLeaveHours += record.hours;
        {
          const split = splitPaidLeaveHours(record.hours, remainingAnnualLeaveBalance);
          paidHours.annualLeaveHours += split.paidHours;
          remainingAnnualLeaveBalance = split.remainingBalanceHours;
        }
        break;
      case LeaveType.SICK_LEAVE:
        hours.sickLeaveHours += record.hours;
        break;
      case LeaveType.PERSONAL_LEAVE:
        hours.personalLeaveHours += record.hours;
        break;
      case LeaveType.COMPENSATORY_TIME:
        hours.compTimeHours += record.hours;
        {
          const split = splitPaidLeaveHours(record.hours, remainingCompTimeBalance);
          paidHours.compTimeHours += split.paidHours;
          remainingCompTimeBalance = split.remainingBalanceHours;
        }
        break;
    }
  }

  payPercentages.sickLeave =
    sickLeaveTemplate && hours.sickLeaveHours > 0
      ? calculateSickLeavePayPercentageFromSegments({
          previousSickLeaveDays,
          currentSickLeaveHours: hours.sickLeaveHours,
          standardDailyHours,
          segments: sickLeaveTemplate.segments.map((segment) => ({
            startDay: segment.startDay,
            endDay: segment.endDay,
            payPercentage: segment.payPercentage,
          })),
        })
      : payPercentages.sickLeave;

  return calculatePayrollFromInputs({
    hours,
    paidHours,
    payPercentages,
    employeePayRule,
    weeklyHoursRule,
    salaryRuleId: salaryRuleConfig?.id ?? null,
    ruleEffectiveFrom,
    ruleEffectiveTo,
    sickLeaveTemplate: sickLeaveTemplateSnapshot,
  });
}

export async function calculatePayrollForWeek(
  userId: string,
  weekStart: Date,
  weekEnd: Date,
): Promise<PayrollCalculationResult> {
  return calculatePayrollForPeriod(userId, weekStart, weekEnd);
}
