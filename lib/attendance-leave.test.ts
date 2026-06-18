import assert from "node:assert/strict";
import { LeaveType } from "@prisma/client";
import {
  BALANCE_TRACKED_LEAVE_TYPES,
  LEAVE_TYPE_LABELS,
  getApprovedBalanceDelta,
  isBalanceTrackedLeaveType,
  normalizeLeaveHours,
} from "./attendance-leave";

assert.deepEqual(Object.keys(LEAVE_TYPE_LABELS), [
  LeaveType.ANNUAL_LEAVE,
  LeaveType.SICK_LEAVE,
  LeaveType.PERSONAL_LEAVE,
  LeaveType.COMPENSATORY_TIME,
]);

assert.deepEqual(BALANCE_TRACKED_LEAVE_TYPES, [
  LeaveType.ANNUAL_LEAVE,
  LeaveType.COMPENSATORY_TIME,
]);
assert.equal(isBalanceTrackedLeaveType(LeaveType.ANNUAL_LEAVE), true);
assert.equal(isBalanceTrackedLeaveType(LeaveType.COMPENSATORY_TIME), true);
assert.equal(isBalanceTrackedLeaveType(LeaveType.SICK_LEAVE), false);
assert.equal(isBalanceTrackedLeaveType(LeaveType.PERSONAL_LEAVE), false);

assert.equal(normalizeLeaveHours(1.234), 1.2);
assert.equal(normalizeLeaveHours(0.04), 0);

assert.equal(
  getApprovedBalanceDelta({
    leaveType: LeaveType.ANNUAL_LEAVE,
    hours: 8,
    direction: "grant",
  }),
  8,
);
assert.equal(
  getApprovedBalanceDelta({
    leaveType: LeaveType.COMPENSATORY_TIME,
    hours: 2.5,
    direction: "usage",
  }),
  -2.5,
);
assert.equal(
  getApprovedBalanceDelta({
    leaveType: LeaveType.SICK_LEAVE,
    hours: 8,
    direction: "usage",
  }),
  0,
);

console.log("attendance-leave tests passed");
