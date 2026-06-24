import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const schema = readFileSync("prisma/schema.prisma", "utf8");
const hoursReviews = readFileSync("lib/actions/hours-reviews.ts", "utf8");
const teamPanel = readFileSync("components/team/hours-review-panel.tsx", "utf8");
const payroll = readFileSync("lib/payroll-calculation-service.ts", "utf8");

assert.match(schema, /enum WeeklyWorkHourOverrideScope\s*\{[\s\S]*GLOBAL[\s\S]*USER[\s\S]*\}/);
assert.match(schema, /enum WeeklyConfirmationSource\s*\{[\s\S]*EMPLOYEE_MANUAL[\s\S]*LEADER_MANUAL[\s\S]*SYSTEM_AUTO[\s\S]*\}/);
assert.match(schema, /model WeeklyWorkHourOverride\s*\{[\s\S]*scope\s+WeeklyWorkHourOverrideScope/);
assert.match(schema, /model WeeklyWorkHourOverride\s*\{[\s\S]*standardWeeklyHours\s+Float/);
assert.match(schema, /model WeeklyWorkHourOverride\s*\{[\s\S]*reason\s+String/);
assert.match(schema, /model WeeklyHoursReview\s*\{[\s\S]*confirmedBy\s+String\?/);
assert.match(schema, /model WeeklyHoursReview\s*\{[\s\S]*confirmationSource\s+WeeklyConfirmationSource\?/);

assert.match(hoursReviews, /getEffectiveWeeklyHours/);
assert.match(hoursReviews, /autoConfirmExpiredWeeklyReviews/);
assert.match(hoursReviews, /confirmationSource:\s*WeeklyConfirmationSource\.EMPLOYEE_MANUAL/);
assert.match(hoursReviews, /confirmationSource:\s*WeeklyConfirmationSource\.SYSTEM_AUTO/);
assert.match(hoursReviews, /confirmationSource:\s*WeeklyConfirmationSource\.LEADER_MANUAL/);

assert.match(teamPanel, /周标准工时调整|standardWeeklyHours|WeeklyWorkHourOverride/);
assert.match(payroll, /getEffectiveWeeklyHours/);
assert.match(payroll, /standardWeeklyHours/);
assert.match(payroll, /weeklyHoursRule/);

console.log("weekly work hours schema contract tests passed");
