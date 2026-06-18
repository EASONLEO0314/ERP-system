import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const schema = readFileSync("prisma/schema.prisma", "utf8");
const reportsAction = readFileSync("lib/actions/reports.ts", "utf8");
const reportValidation = readFileSync("lib/report-validation.ts", "utf8");
const editor = readFileSync("components/reports/report-items-editor.tsx", "utf8");
const form = readFileSync("components/reports/report-form.tsx", "utf8");

assert.match(schema, /enum DailyReportItemSource\s*\{/);
assert.match(schema, /MANUAL/);
assert.match(schema, /SYSTEM_GENERATED/);
assert.match(schema, /APPROVAL_GENERATED/);
assert.match(schema, /HR_ADJUSTMENT/);
assert.match(schema, /model DailyReportItem\s*\{[\s\S]*source\s+DailyReportItemSource\s+@default\(MANUAL\)/);
assert.match(schema, /model DailyReportItem\s*\{[\s\S]*locked\s+Boolean\s+@default\(false\)/);
assert.match(schema, /model DailyReportItem\s*\{[\s\S]*lockedReason\s+String\?/);
assert.match(schema, /model DailyReportItem\s*\{[\s\S]*sourceRef\s+String\?/);

assert.match(reportValidation, /id:\s*z\.string\(\)\.optional\(\)/);
assert.match(reportValidation, /source:\s*z\.nativeEnum\(DailyReportItemSource\)/);
assert.match(reportsAction, /mergeReportItemsForLockedUpdate/);
assert.match(reportsAction, /getReportCapacityForDate/);
assert.match(reportsAction, /assertManualHoursWithinCapacity/);
assert.match(reportsAction, /prisma\.auditLog\.create/);

assert.match(editor, /锁定/);
assert.match(editor, /locked/);
assert.match(form, /剩余可填工时/);
assert.match(form, /getReportCapacityForDate/);

console.log("report locking schema contract tests passed");
