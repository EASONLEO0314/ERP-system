import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const service = readFileSync("lib/payroll-calculation-service.ts", "utf8");
const previewAction = readFileSync("lib/actions/salary-preview.ts", "utf8");
const salaryRulesAction = readFileSync("lib/actions/salary-rules.ts", "utf8");
const hoursReviewsAction = readFileSync("lib/actions/hours-reviews.ts", "utf8");
const salaryCalculatorPage = readFileSync("app/(dashboard)/salary-calculator/page.tsx", "utf8");

assert.match(service, /calculatePayrollForPeriod/);
assert.match(service, /calculatePayrollForWeek/);
assert.match(service, /calculatePayrollFromInputs/);
assert.match(service, /EmployeePayMode\.INTERN_HOURLY/);
assert.match(service, /EmployeePayMode\.FULL_TIME_DAILY_8H/);
assert.match(service, /EmployeePayMode\.FULL_TIME_WEEKLY_40H/);

assert.match(previewAction, /calculatePayrollForWeek/);
assert.match(salaryRulesAction, /calculatePayrollForPeriod/);
assert.match(hoursReviewsAction, /calculatePayrollForWeek/);
assert.match(salaryCalculatorPage, /getSalaryPreviewForDate/);

assert.doesNotMatch(previewAction, /SalaryCalculator\.calculateSalaryForWeek/);
assert.doesNotMatch(salaryRulesAction, /SalaryCalculator\.calculateSalaryForWeek/);
assert.doesNotMatch(hoursReviewsAction, /SalaryCalculator\.calculateSalaryForWeek/);
assert.doesNotMatch(salaryCalculatorPage, /SalaryCalculator\.calculateSalary/);

assert.match(salaryRulesAction, /ruleSnapshot:\s*salary\.ruleSnapshot/);
assert.match(hoursReviewsAction, /ruleSnapshot:\s*salary\.ruleSnapshot/);

console.log("payroll calculation service contract tests passed");
