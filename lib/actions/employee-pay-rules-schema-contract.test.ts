import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const schema = readFileSync("prisma/schema.prisma", "utf8");
const action = readFileSync("lib/actions/employee-pay-rules.ts", "utf8");
const shared = readFileSync("lib/employee-pay-rules.ts", "utf8");
const page = readFileSync(
  "app/(dashboard)/settings/employee-pay-rules/page.tsx",
  "utf8",
);
const client = readFileSync(
  "components/settings/employee-pay-rules-client.tsx",
  "utf8",
);
const sidebar = readFileSync("components/app-sidebar.tsx", "utf8");
const layout = readFileSync("app/(dashboard)/layout.tsx", "utf8");

assert.match(schema, /enum EmployeePayMode\s*\{[\s\S]*FULL_TIME_DAILY_8H/);
assert.match(schema, /enum EmployeePayMode\s*\{[\s\S]*FULL_TIME_WEEKLY_40H/);
assert.match(schema, /enum EmployeePayMode\s*\{[\s\S]*INTERN_HOURLY/);
assert.match(schema, /enum EmployeePayMode\s*\{[\s\S]*PART_TIME_HOURLY/);
assert.match(schema, /model EmployeePayRule\s*\{[\s\S]*userId\s+String/);
assert.match(schema, /model EmployeePayRule\s*\{[\s\S]*employeeType\s+EmployeeType/);
assert.match(schema, /model EmployeePayRule\s*\{[\s\S]*payMode\s+EmployeePayMode/);
assert.match(schema, /model EmployeePayRule\s*\{[\s\S]*effectiveFrom\s+DateTime/);
assert.match(schema, /model EmployeePayRule\s*\{[\s\S]*enabled\s+Boolean\s+@default\(true\)/);
assert.match(schema, /model EmployeePayRule\s*\{[\s\S]*note\s+String\?/);
assert.match(schema, /model User\s*\{[\s\S]*EmployeePayRule\s+EmployeePayRule\[\]/);
assert.match(schema, /@@index\(\[userId, enabled, effectiveFrom\]\)/);

assert.match(action, /SystemRole\.SUPER_ADMIN/);
assert.match(action, /getDefaultEmployeePayRule/);
assert.match(shared, /FULL_TIME_DAILY_8H/);
assert.match(action, /getEmployeePayRules/);
assert.match(action, /createOrUpdateEmployeePayRule/);
assert.match(action, /getEmployeePayRuleUsers/);
assert.doesNotMatch(action, /salaryRecordSnapshot\.(create|update|upsert|delete)/);

assert.match(client, /getDefaultEmployeePayRule/);
assert.match(client, /createOrUpdateEmployeePayRule/);
assert.match(client, /EmployeePayMode/);
assert.match(page, /超级管理员/);
assert.match(client, /默认规则/);

assert.match(sidebar, /\/settings\/employee-pay-rules/);
assert.match(layout, /\/settings\/employee-pay-rules/);
assert.match(layout, /SystemRole\.SUPER_ADMIN/);

console.log("employee pay rules schema contract tests passed");
