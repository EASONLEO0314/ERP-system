import assert from "node:assert/strict";
import { LeaveType } from "@prisma/client";
import {
  normalizeFeishuLeaveApproval,
  normalizeFeishuOvertimeApproval,
  splitLeaveHoursByDate,
} from "./feishu-approval-processing";

const baseApproval = {
  type: "leave",
  instance_id: "202606180001",
  serial_number: "L-001",
  applicant_id: "ou_test",
  applicant_name: "测试员工",
  status: "APPROVED",
};

const annualLeave = normalizeFeishuLeaveApproval({
  ...baseApproval,
  detail: {
    leave_type: "年假",
    date_start: "2026-06-18T09:00:00+08:00",
    date_end: "2026-06-18T18:00:00+08:00",
    date_interval: 1,
    unit: "天",
  },
});

assert.equal(annualLeave.leaveType, LeaveType.ANNUAL_LEAVE);
assert.equal(annualLeave.hours, 8);

const sickLeave = normalizeFeishuLeaveApproval({
  ...baseApproval,
  detail: {
    leave_type: "病假",
    date_start: "2026-06-18T09:00:00+08:00",
    date_end: "2026-06-18T13:00:00+08:00",
    date_interval: 4,
    unit: "小时",
  },
});

assert.equal(sickLeave.leaveType, LeaveType.SICK_LEAVE);
assert.equal(sickLeave.hours, 4);

const split = splitLeaveHoursByDate({
  startTime: new Date("2026-06-18T01:00:00.000Z"),
  endTime: new Date("2026-06-20T10:00:00.000Z"),
  hours: 16,
});

assert.deepEqual(
  split.map((item) => item.hours),
  [8, 8],
);

assert.throws(
  () =>
    normalizeFeishuLeaveApproval({
      ...baseApproval,
      detail: {
        leave_type: "婚假",
        date_start: "2026-06-18T09:00:00+08:00",
        date_end: "2026-06-18T18:00:00+08:00",
        date_interval: 1,
        unit: "天",
      },
    }),
  /无法匹配请假类型/,
);

const overtime = normalizeFeishuOvertimeApproval({
  type: "overtime",
  instance_id: "202606180002",
  serial_number: "O-001",
  applicant_id: "ou_test",
  applicant_name: "测试员工",
  status: "APPROVED",
  detail: {
    date_start: "2026-06-18T18:00:00+08:00",
    date_end: "2026-06-18T21:00:00+08:00",
    hours: "3",
    reason: "项目上线",
    convert_to_comp_time: true,
  },
});

assert.equal(overtime.hours, 3);
assert.equal(overtime.reason, "项目上线");
assert.equal(overtime.convertToCompTime, true);

assert.throws(
  () =>
    normalizeFeishuOvertimeApproval({
      type: "overtime",
      instance_id: "202606180003",
      status: "PENDING",
      detail: { hours: 2 },
    }),
  /加班审批未通过/,
);

console.log("feishu approval processing tests passed");
