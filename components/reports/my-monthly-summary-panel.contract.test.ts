import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync("app/(dashboard)/reports/mine/page.tsx", "utf8");
const action = readFileSync("lib/actions/hours-reviews.ts", "utf8");
const panelPath = "components/reports/my-monthly-summary-panel.tsx";

assert.match(page, /MyMonthlySummaryPanel/);
assert.match(page, /myMonthlySummaries=\{myMonthlySummaries\}/);

const panel = readFileSync(panelPath, "utf8");
assert.match(panel, /"use client"/);
assert.match(panel, /acknowledgeMonthlySummary/);
assert.match(panel, /确认月度总结/);
assert.match(panel, /summary\.status\s*===\s*ReviewStatus\.PENDING/);
assert.match(panel, /summary\.employeeAckAt\s*===\s*null/);
assert.match(panel, /router\.refresh\(\)/);

const acknowledgeMonthlySummary =
  action.match(
    /export async function acknowledgeMonthlySummary[\s\S]*?(?=\nexport async function getPendingReviewCount|\s*$)/,
  )?.[0] ?? "";

assert.match(acknowledgeMonthlySummary, /summary\.userId !== user\.id/);
assert.match(acknowledgeMonthlySummary, /employeeAckAt:\s*now/);
assert.match(acknowledgeMonthlySummary, /status:\s*ReviewStatus\.CONFIRMED/);
assert.match(acknowledgeMonthlySummary, /revalidatePath\("\/reports\/mine"\)/);
assert.doesNotMatch(acknowledgeMonthlySummary, /leaderConfirmAt/);

console.log("my monthly summary panel contract tests passed");
