import assert from "node:assert/strict";
import { DailyReportItemSource } from "@prisma/client";
import {
  calculateReportCapacity,
  canActorEditLockedReportItems,
  mergeReportItemsForLockedUpdate,
} from "./report-locking";

assert.deepEqual(
  calculateReportCapacity({
    standardDailyHours: 8,
    lockedHours: 4,
    approvedLeaveHours: 0,
    manualCountableHours: 3.5,
  }),
  {
    standardDailyHours: 8,
    occupiedHours: 4,
    remainingManualHours: 4,
    manualCountableHours: 3.5,
    exceedsRemaining: false,
  },
);

assert.equal(
  calculateReportCapacity({
    standardDailyHours: 8,
    lockedHours: 4,
    approvedLeaveHours: 2,
    manualCountableHours: 3,
  }).exceedsRemaining,
  true,
);

assert.equal(canActorEditLockedReportItems({ actorRole: "MEMBER", actorUserId: "u1", ownerId: "u1" }), false);
assert.equal(canActorEditLockedReportItems({ actorRole: "SUPER_ADMIN", actorUserId: "u2", ownerId: "u1" }), true);

const merged = mergeReportItemsForLockedUpdate({
  existingItems: [
    {
      id: "locked",
      projectId: "p1",
      workStatusId: "ws1",
      hours: 4,
      content: "leave",
      source: DailyReportItemSource.APPROVAL_GENERATED,
      locked: true,
      lockedReason: "approved leave",
      sourceRef: "leave-1",
    },
  ],
  incomingItems: [
    { projectId: "p2", workStatusId: "ws2", hours: 4, content: "manual" },
  ],
  canEditLocked: false,
});

assert.equal(merged.length, 2);
assert.equal(merged[0].id, "locked");
assert.equal(merged[0].locked, true);
assert.equal(merged[1].source, DailyReportItemSource.MANUAL);
assert.equal(merged[1].locked, false);

assert.throws(() =>
  mergeReportItemsForLockedUpdate({
    existingItems: [
      {
        id: "locked",
        projectId: "p1",
        workStatusId: "ws1",
        hours: 4,
        content: "leave",
        source: DailyReportItemSource.SYSTEM_GENERATED,
        locked: true,
        lockedReason: null,
        sourceRef: null,
      },
    ],
    incomingItems: [
      { id: "locked", projectId: "p1", workStatusId: "ws1", hours: 3, content: "changed" },
    ],
    canEditLocked: false,
  }),
);

console.log("report locking tests passed");
