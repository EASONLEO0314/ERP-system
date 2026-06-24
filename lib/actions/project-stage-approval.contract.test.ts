import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const schema = readFileSync("prisma/schema.prisma", "utf8");
const projectActions = readFileSync("lib/actions/projects.ts", "utf8");
const stagePanel = readFileSync("components/projects/business-stage-panel.tsx", "utf8");
const approvalsPage = readFileSync("app/(dashboard)/approvals/page.tsx", "utf8");
const approvalsRoute = readFileSync("app/api/approvals/route.ts", "utf8");

assert.match(schema, /enum ProjectStageSubmissionStatus\s*\{[\s\S]*PENDING[\s\S]*APPROVED[\s\S]*REJECTED/);
assert.match(schema, /model ProjectStageSubmission\s*\{[\s\S]*projectPhaseId\s+String/);
assert.match(schema, /model ProjectStageAttachment\s*\{[\s\S]*submissionId\s+String/);
assert.match(schema, /\w+\s+ProjectStageSubmission\[\]/);
assert.match(schema, /\w+\s+ProjectStageAttachment\[\]/);

assert.match(projectActions, /submitProjectStageForApproval/);
assert.match(projectActions, /reviewProjectStageSubmission/);
assert.match(projectActions, /getProjectStageSubmissionsForApprovalCenter/);
assert.match(projectActions, /ProjectStageSubmissionStatus\.PENDING/);
assert.match(projectActions, /PhaseStatus\.APPROVED/);
assert.match(projectActions, /PhaseStatus\.REJECTED/);
assert.match(projectActions, /PhaseStatus\.IN_PROGRESS/);
assert.match(projectActions, /PhaseStatus\.NOT_STARTED/);

assert.match(stagePanel, /\/api\/project-stage-submissions/);
assert.match(stagePanel, /已有待审批记录|提交审批/);
assert.match(stagePanel, /附件/);

assert.match(approvalsPage, /project:\s*"项目审批"/);
assert.match(approvalsPage, /reviewProjectStageSubmission/);
assert.match(approvalsPage, /通过/);
assert.match(approvalsPage, /打回/);
assert.match(approvalsRoute, /typeParam === "project"/);

console.log("project stage approval contract tests passed");
