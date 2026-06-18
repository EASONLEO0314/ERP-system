import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const schema = readFileSync("prisma/schema.prisma", "utf8");
const annualAction = readFileSync("lib/actions/annual-leave-rules.ts", "utf8");
const sickAction = readFileSync("lib/actions/sick-leave-rules.ts", "utf8");
const payroll = readFileSync("lib/payroll-calculation-service.ts", "utf8");

assert.match(schema, /model AnnualLeaveRuleConfig\s*\{[\s\S]*name\s+String/);
assert.match(schema, /model AnnualLeaveRuleConfig\s*\{[\s\S]*enabled\s+Boolean\s+@default\(true\)/);
assert.match(schema, /model AnnualLeaveRuleConfig\s*\{[\s\S]*remark\s+String\?/);
assert.match(schema, /model SickLeaveRuleTemplate\s*\{/);
assert.match(schema, /model SickLeaveRuleSegment\s*\{/);
assert.match(schema, /SickLeaveRuleTemplate\s+SickLeaveRuleTemplate/);

assert.match(annualAction, /prisma\.annualLeaveRuleConfig\.create/);
assert.match(annualAction, /prisma\.annualLeaveRuleConfig\.findMany/);
assert.doesNotMatch(annualAction, /defaultRules\s*=/);
assert.doesNotMatch(annualAction, /console\.log/);

assert.match(sickAction, /sickLeaveRuleTemplate\.create/);
assert.match(sickAction, /sickLeaveRuleSegment\.createMany/);
assert.doesNotMatch(sickAction, /prisma\.salaryRuleConfig\.create\(\{[\s\S]*sickLeavePayPercentages/);

assert.match(payroll, /getLeaveBalancesForPayroll/);
assert.match(payroll, /getEffectiveSickLeaveTemplateForPayroll/);
assert.match(payroll, /sickLeaveTemplate/);

console.log("leave rules schema contract tests passed");
