import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const schema = readFileSync("prisma/schema.prisma", "utf8");
const action = readFileSync("lib/actions/attendance-leave.ts", "utf8");
const leave = readFileSync("lib/attendance-leave.ts", "utf8");

assert.match(schema, /enum LeaveRecordSource\s*\{[\s\S]*MANUAL[\s\S]*FEISHU_APPROVAL[\s\S]*SYSTEM_GENERATED[\s\S]*\}/);
assert.match(schema, /enum LeaveApprovalStatus\s*\{[\s\S]*PENDING[\s\S]*APPROVED[\s\S]*REJECTED[\s\S]*CANCELED[\s\S]*\}/);
assert.match(schema, /model LeaveBalance\s*\{[\s\S]*id\s+String\s+@id @default\(cuid\(\)\)[\s\S]*updatedAt\s+DateTime\s+@updatedAt/);
assert.match(schema, /model LeaveGrantRecord\s*\{[\s\S]*source\s+LeaveRecordSource[\s\S]*approvalStatus\s+LeaveApprovalStatus\s+@default\(APPROVED\)/);
assert.match(schema, /model LeaveUsageRecord\s*\{[\s\S]*source\s+LeaveRecordSource[\s\S]*approvalStatus\s+LeaveApprovalStatus\s+@default\(PENDING\)/);

assert.doesNotMatch(action, /id:\s*randomUUID\(\)/);
assert.doesNotMatch(action, /updatedAt:\s*new Date\(\)/);

assert.doesNotMatch(leave, /"ANNUAL"/);
assert.doesNotMatch(leave, /"SICK"/);
assert.doesNotMatch(leave, /"PERSONAL"/);
assert.doesNotMatch(leave, /"COMP_TIME"/);
assert.match(leave, /LeaveType\.ANNUAL_LEAVE/);
assert.match(leave, /LeaveType\.SICK_LEAVE/);
assert.match(leave, /LeaveType\.PERSONAL_LEAVE/);
assert.match(leave, /LeaveType\.COMPENSATORY_TIME/);

console.log("attendance leave schema contract tests passed");
