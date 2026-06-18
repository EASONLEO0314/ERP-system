import assert from "node:assert/strict";
import { SalaryCalculator } from "./salary-calculator";

const fullTimeResult = SalaryCalculator.calculateSalary(
  40,
  8,
  4,
  8,
  8,
  100,
  {
    hourlyRatePercentage: 50,
    annualLeavePayPercentage: 100,
    sickLeavePayPercentage: 80,
    personalLeavePayPercentage: 0,
    compTimePayPercentage: 100,
    standardDailyHours: 8,
  },
);

assert.equal(fullTimeResult.salaryHours, 39.2);
assert.equal(fullTimeResult.salaryDays, 4.9);

const internResult = SalaryCalculator.calculateInternSalary(40, 8, 8);

assert.equal(internResult.salaryHours, 32);
assert.equal(internResult.salaryDays, 4);
assert.equal(internResult.workPayPercentage, 100);
assert.equal(internResult.annualLeavePayPercentage, 0);
assert.equal(internResult.sickLeavePayPercentage, 0);
assert.equal(internResult.personalLeavePayPercentage, 0);
assert.equal(internResult.compTimePayPercentage, 0);

const overLeaveResult = SalaryCalculator.calculateInternSalary(6, 8, 8);

assert.equal(overLeaveResult.salaryHours, 0);
assert.equal(overLeaveResult.salaryDays, 0);

const unpaidLeaveResult = SalaryCalculator.calculateSalary(
  40,
  8,
  4,
  8,
  8,
  100,
  {
    hourlyRatePercentage: 100,
    annualLeavePayPercentage: 0,
    sickLeavePayPercentage: 80,
    personalLeavePayPercentage: 0,
    compTimePayPercentage: 0,
    standardDailyHours: 8,
  },
);

assert.equal(unpaidLeaveResult.nonPayableAnnualLeaveHours, 8);
assert.equal(unpaidLeaveResult.nonPayableCompTimeHours, 8);
assert.deepEqual(unpaidLeaveResult.nonPayableLeaveReasons, [
  "年假余额不足，8 小时不计薪",
  "病假按 80% 计薪，0.8 小时不计薪",
  "事假 8 小时不计薪，计薪比例为 0%",
  "调休余额不足，8 小时不计薪",
]);

console.log("salary-calculator tests passed");
