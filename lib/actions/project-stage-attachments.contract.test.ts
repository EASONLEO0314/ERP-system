import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const schema = readFileSync("prisma/schema.prisma", "utf8");
const stagePanel = readFileSync("components/projects/business-stage-panel.tsx", "utf8");
const approvalsPage = readFileSync("app/(dashboard)/approvals/page.tsx", "utf8");
const uploadRoute = readFileSync("app/api/project-stage-submissions/route.ts", "utf8");
const downloadRoute = readFileSync("app/api/project-stage-attachments/[id]/download/route.ts", "utf8");
const attachmentLib = readFileSync("lib/project-stage-attachments.ts", "utf8");

assert.match(schema, /model ProjectStageAttachment\s*\{[\s\S]*storageKey\s+String\?/);
assert.match(schema, /model ProjectStageAttachment\s*\{[\s\S]*uploadedById\s+String\?/);
assert.match(schema, /model ProjectStageAttachment\s*\{[\s\S]*uploadedAt\s+DateTime\?/);
assert.match(schema, /ProjectStageAttachmentUploader/);

assert.match(attachmentLib, /MAX_PROJECT_STAGE_ATTACHMENT_SIZE_BYTES\s*=\s*20\s*\*\s*1024\s*\*\s*1024/);
assert.match(attachmentLib, /ALLOWED_PROJECT_STAGE_ATTACHMENT_EXTENSIONS/);
assert.match(attachmentLib, /assertProjectStageAttachmentAllowed/);
assert.match(attachmentLib, /buildProjectStageAttachmentDownloadUrl/);
assert.match(attachmentLib, /getProjectStageAttachmentDownload/);

assert.match(uploadRoute, /request\.formData\(\)/);
assert.match(uploadRoute, /attachments/);
assert.match(uploadRoute, /writeProjectStageAttachmentFile/);
assert.match(uploadRoute, /uploadedById:\s*user\.id/);

assert.match(downloadRoute, /getProjectStageAttachmentDownload/);
assert.match(downloadRoute, /Content-Disposition/);

assert.match(stagePanel, /type="file"/);
assert.match(stagePanel, /multiple/);
assert.match(stagePanel, /FormData/);
assert.match(stagePanel, /\/api\/project-stage-submissions/);
assert.doesNotMatch(stagePanel, /附件链接/);

assert.match(approvalsPage, /downloadUrl/);
assert.match(approvalsPage, /上传人/);
assert.match(approvalsPage, /上传时间/);

console.log("project stage attachments contract tests passed");
