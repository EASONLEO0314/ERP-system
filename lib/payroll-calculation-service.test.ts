import assert from "node:assert/strict";
import { EmployeePayMode, EmployeeType } from "@prisma/client";
import { calculatePayrollFromInputs } from "./payroll-calculation-service";

const fullTime = calculatePayrollFromInputs({
  hours: {
    workHours: 20,
    annualLeaveHours: 8,
    sickLeaveHours: 8,
    personalLeaveHours: 4,
    compTimeHours: 0,
    overtimeHours: 0,
  },
  paidHours: {
    annualLeaveHours: 8,
    compTimeHours: 0,
  },
  payPercentages: {
    work: 100,
    annualLeave: 100,
    sickLeave: 70,
    personalLeave: 0,
    compTime: 100,
  },
  employeePayRule: {
    id: "rule-full-time",
    source: "EMPLOYEE_RULE",
    employeeType: EmployeeType.FULL_TIME,
    payMode: EmployeePayMode.FULL_TIME_DAILY_8H,
    standardDailyHours: 8,
    standardWeeklyHours: 40,
    effectiveFrom: "2026-01-01",
  },
  calculationTime: "2026-06-18T00:00:00.000Z",
});

assert.equal(fullTime.salaryHours, 33.6);
assert.equal(fullTime.salaryDays, 4.2);
assert.equal(fullTime.workHours, 20);
assert.equal(fullTime.sickLeavePayPercentage, 70);
assert.ok(fullTime.nonPayableLeaveReasons.some((reason) => reason.includes("事假")));
assert.equal(fullTime.employeePayRule.payMode, EmployeePayMode.FULL_TIME_DAILY_8H);
assert.equal(fullTime.calculatedAt, "2026-06-18T00:00:00.000Z");

const intern = calculatePayrollFromInputs({
  hours: {
    workHours: 20,
    annualLeaveHours: 4,
    sickLeaveHours: 4,
    personalLeaveHours: 0,
    compTimeHours: 0,
    overtimeHours: 0,
  },
  paidHours: {
    annualLeaveHours: 4,
    compTimeHours: 0,
  },
  payPercentages: {
    work: 100,
    annualLeave: 100,
    sickLeave: 70,
    personalLeave: 0,
    compTime: 100,
  },
  employeePayRule: {
    id: "rule-intern",
    source: "EMPLOYEE_RULE",
    employeeType: EmployeeType.INTERN,
    payMode: EmployeePayMode.INTERN_HOURLY,
    standardDailyHours: 8,
    standardWeeklyHours: 40,
    effectiveFrom: "2026-01-01",
  },
  calculationTime: "2026-06-18T00:00:00.000Z",
});

assert.equal(intern.salaryHours, 20);
assert.equal(intern.salaryDays, 2.5);
assert.equal(intern.workPayPercentage, 100);
assert.equal(intern.annualLeavePayPercentage, 0);
assert.equal(intern.sickLeavePayPercentage, 0);
assert.ok(intern.nonPayableLeaveReasons.some((reason) => reason.includes("实习员工")));

console.log("payroll calculation service tests passed");
