import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const myReportsPage = readFileSync("app/(dashboard)/reports/mine/page.tsx", "utf8");
const hoursReviewPanel = readFileSync("components/team/hours-review-panel.tsx", "utf8");
const statusBadge = readFileSync("components/ui/status-badge.tsx", "utf8");

assert.doesNotMatch(myReportsPage, /<Button[^>]*\basChild\b/);
assert.doesNotMatch(hoursReviewPanel, /ReviewStatus\.ADJUSTED/);
assert.doesNotMatch(statusBadge, /\bADJUSTED\b/);
assert.match(statusBadge, /\bAPPROVED\b/);

console.log("ui display contract tests passed");
