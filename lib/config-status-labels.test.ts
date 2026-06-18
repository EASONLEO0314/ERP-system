import assert from "node:assert/strict";
import {
  EmployeeType,
  PhaseStatus,
  ProjectStatus,
  ReviewStatus,
  WorkScheduleType,
} from "@prisma/client";
import {
  EMPLOYEE_TYPE_LABELS,
  PHASE_STATUS_LABELS,
  PROJECT_STATUS_LABELS,
  REVIEW_STATUS_LABELS,
  WORK_SCHEDULE_LABELS,
} from "@/lib/config";

for (const status of Object.values(ProjectStatus)) {
  assert.equal(
    typeof PROJECT_STATUS_LABELS[status as keyof typeof PROJECT_STATUS_LABELS],
    "string",
    `Missing project status label for ${status}`,
  );
}

for (const status of Object.values(PhaseStatus)) {
  assert.equal(
    typeof PHASE_STATUS_LABELS[status as keyof typeof PHASE_STATUS_LABELS],
    "string",
    `Missing phase status label for ${status}`,
  );
}

for (const status of Object.values(ReviewStatus)) {
  assert.equal(
    typeof REVIEW_STATUS_LABELS[status as keyof typeof REVIEW_STATUS_LABELS],
    "string",
    `Missing review status label for ${status}`,
  );
}

for (const type of Object.values(WorkScheduleType)) {
  assert.equal(
    typeof WORK_SCHEDULE_LABELS[type as keyof typeof WORK_SCHEDULE_LABELS],
    "string",
    `Missing work schedule label for ${type}`,
  );
}

for (const type of Object.values(EmployeeType)) {
  assert.equal(
    typeof EMPLOYEE_TYPE_LABELS[type as keyof typeof EMPLOYEE_TYPE_LABELS],
    "string",
    `Missing employee type label for ${type}`,
  );
}

console.log("config status label tests passed");
