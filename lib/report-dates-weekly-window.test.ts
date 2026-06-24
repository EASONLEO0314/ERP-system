import assert from "node:assert/strict";
import {
  canMemberEditReportDate,
  getAllowedReportDateRange,
  getWeeklyReportEditDeadline,
} from "./report-dates";

const mondayBeforeMidnight = new Date("2026-06-22T23:59:00+08:00");
const tuesdayMidnight = new Date("2026-06-23T00:00:00+08:00");

assert.deepEqual(getAllowedReportDateRange(mondayBeforeMidnight), {
  min: new Date("2026-06-15T00:00:00+08:00"),
  max: new Date("2026-06-22T00:00:00+08:00"),
  minStr: "2026-06-15",
  maxStr: "2026-06-22",
});

assert.equal(
  canMemberEditReportDate(new Date("2026-06-15T00:00:00+08:00"), mondayBeforeMidnight),
  true,
);
assert.equal(
  canMemberEditReportDate(new Date("2026-06-21T00:00:00+08:00"), mondayBeforeMidnight),
  true,
);
assert.equal(
  canMemberEditReportDate(new Date("2026-06-15T00:00:00+08:00"), tuesdayMidnight),
  false,
);
assert.equal(
  canMemberEditReportDate(new Date("2026-06-24T00:00:00+08:00"), tuesdayMidnight),
  false,
);

assert.equal(
  getWeeklyReportEditDeadline(new Date("2026-06-15T00:00:00+08:00")).toISOString(),
  new Date("2026-06-23T00:00:00+08:00").toISOString(),
);

console.log("weekly report date window tests passed");
