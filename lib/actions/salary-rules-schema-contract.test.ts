import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const schema = readFileSync("prisma/schema.prisma", "utf8");
const action = readFileSync("lib/actions/salary-rules.ts", "utf8");
const snapshotPage = readFileSync("app/(dashboard)/salary-snapshots/page.tsx", "utf8");

assert.match(schema, /model SalaryRuleConfig\s*\{[\s\S]*id\s+String\s+@id @default\(cuid\(\)\)/);
assert.match(schema, /model SalaryRuleConfig\s*\{[\s\S]*updatedAt\s+DateTime\s+@updatedAt/);
assert.match(schema, /model SalaryRuleConfig\s*\{[\s\S]*User\s+User\?/);
assert.match(schema, /model SalaryRuleConfig\s*\{[\s\S]*Project\s+Project\?/);

assert.match(action, /include:\s*\{\s*Project:\s*\{\s*select:\s*\{\s*name:\s*true\s*\}/);
assert.match(action, /User:\s*\{\s*select:\s*\{\s*name:\s*true\s*\}/);
assert.doesNotMatch(action, /\bproject:\s*\{\s*select:\s*\{\s*name:\s*true\s*\}/);
assert.match(action, /rule\.Project\?\.name/);
assert.match(action, /rule\.User\?\.name/);
assert.doesNotMatch(action, /rule\.project\?\.name/);
assert.doesNotMatch(action, /rule\.user\?\.name/);

assert.match(action, /LeaveType\.ANNUAL_LEAVE/);
assert.match(action, /LeaveType\.COMPENSATORY_TIME/);
assert.match(action, /LeaveType\.PERSONAL_LEAVE/);
assert.match(action, /LeaveType\.SICK_LEAVE/);
assert.doesNotMatch(action, /LeaveType\.ANNUAL\b/);
assert.doesNotMatch(action, /LeaveType\.COMP_TIME\b/);
assert.doesNotMatch(action, /LeaveType\.PERSONAL\b/);
assert.doesNotMatch(action, /LeaveType\.SICK\b/);

assert.match(snapshotPage, /Array\.from\(\s*new Set/);
assert.match(snapshotPage, /onValueChange=\{\(value\) => setSelectedUserId\(value \?\? ""\)\}/);
assert.match(snapshotPage, /onValueChange=\{\(value\) => setSelectedPeriod\(value \?\? ""\)\}/);

console.log("salary rules schema contract tests passed");
