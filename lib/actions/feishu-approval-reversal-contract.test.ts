import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const processing = readFileSync("lib/feishu-approval-processing.ts", "utf8");
const retryRoute = readFileSync("app/api/approvals/process/route.ts", "utf8");
const approvalsPage = readFileSync("app/(dashboard)/approvals/page.tsx", "utf8");

assert.match(processing, /function isRevokedApprovalStatus/);
assert.match(processing, /async function revokeFeishuLeaveApproval/);
assert.match(processing, /async function revokeFeishuOvertimeApproval/);

assert.match(processing, /salaryRecordSnapshot\.findFirst/);
assert.match(processing, /weeklyHoursReview\.findFirst/);
assert.match(processing, /薪资快照|salary snapshot/);
assert.match(processing, /周报|weekly review/);

assert.match(processing, /dailyReportItem\.deleteMany/);
assert.match(processing, /leaveUsageRecord\.deleteMany/);
assert.match(processing, /leaveGrantRecord\.deleteMany/);
assert.match(processing, /balanceHours:\s*\{\s*decrement:/);
assert.match(processing, /LeaveApprovalStatus\.CANCELED/);
assert.match(processing, /FeishuApprovalProcessStatus\.REVOKED/);

assert.match(processing, /processStatus:\s*FeishuApprovalProcessStatus\.FAILED[\s\S]*processError/);
assert.match(processing, /人工处理|manual/i);

assert.match(retryRoute, /applicant_name/);
assert.match(approvalsPage, /retryBusinessProcess/);
assert.match(approvalsPage, /businessProcess\?\.processStatus === "FAILED"/);

console.log("feishu approval reversal contract tests passed");
