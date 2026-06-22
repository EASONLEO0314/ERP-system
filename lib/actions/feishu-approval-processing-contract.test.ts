import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const schema = readFileSync("prisma/schema.prisma", "utf8");
const processing = readFileSync("lib/feishu-approval-processing.ts", "utf8");
const approvalsRoute = readFileSync("app/api/approvals/route.ts", "utf8");
const retryRoute = readFileSync("app/api/approvals/process/route.ts", "utf8");
const approvalsPage = readFileSync("app/(dashboard)/approvals/page.tsx", "utf8");

assert.match(schema, /enum FeishuApprovalProcessStatus\s*\{[\s\S]*PENDING[\s\S]*PROCESSED[\s\S]*FAILED[\s\S]*REVOKED[\s\S]*IGNORED[\s\S]*\}/);
assert.match(schema, /model FeishuApprovalProcessRecord\s*\{[\s\S]*sourceInstanceId\s+String\s+@unique/);
assert.match(schema, /model FeishuApprovalProcessRecord\s*\{[\s\S]*approvalType\s+String/);
assert.match(schema, /model FeishuApprovalProcessRecord\s*\{[\s\S]*sourceSerialNumber\s+String\?/);
assert.match(schema, /model FeishuApprovalProcessRecord\s*\{[\s\S]*applicantId\s+String\?/);
assert.match(schema, /model FeishuApprovalProcessRecord\s*\{[\s\S]*matchedUserId\s+String\?/);
assert.match(schema, /model FeishuApprovalProcessRecord\s*\{[\s\S]*processStatus\s+FeishuApprovalProcessStatus\s+@default\(PENDING\)/);
assert.match(schema, /model FeishuApprovalProcessRecord\s*\{[\s\S]*processError\s+String\?/);
assert.match(schema, /model FeishuApprovalProcessRecord\s*\{[\s\S]*processedAt\s+DateTime\?/);
assert.match(schema, /model FeishuApprovalProcessRecord\s*\{[\s\S]*linkedLeaveRecordId\s+String\?/);
assert.match(schema, /model FeishuApprovalProcessRecord\s*\{[\s\S]*linkedReportItemId\s+String\?/);
assert.match(schema, /model FeishuApprovalProcessRecord\s*\{[\s\S]*linkedBalanceLedgerId\s+String\?/);
assert.match(schema, /model FeishuApprovalProcessRecord\s*\{[\s\S]*rawDetailSnapshot\s+Json\?/);
assert.match(schema, /model FeishuApprovalProcessRecord\s*\{[\s\S]*@@index\(\[approvalType, processStatus\]\)/);

assert.match(processing, /export async function mergeApprovalProcessRecords/);
assert.match(processing, /export async function ensureApprovalProcessRecord/);
assert.match(processing, /sourceInstanceId:\s*approval\.instance_id/);
assert.match(processing, /businessProcess/);

assert.match(approvalsRoute, /mergeApprovalProcessRecords/);
assert.match(approvalsRoute, /body\.data/);

assert.match(retryRoute, /ensureApprovalProcessRecord/);
assert.match(retryRoute, /POST/);

assert.match(approvalsPage, /overtime:\s*"加班审批"/);
assert.match(approvalsPage, /businessProcess/);
assert.match(approvalsPage, /重试/);

console.log("feishu approval processing contract tests passed");
