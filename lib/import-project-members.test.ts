import assert from "node:assert/strict";
import {
  buildProjectImportPlan,
  parseImportCSV,
  TEMPLATE_HEADERS,
} from "./import-project-members";

const csv = [
  TEMPLATE_HEADERS.join(","),
  ",项目A,张三,研发,阶段1,\"李四,王五\",,2026-01-01,,进行中",
  ",项目A,张三,研发,阶段2,李四,,,,",
  "P-001,项目B,赵六,业务,,钱七,,,,暂停",
].join("\n");

const rows = parseImportCSV(csv);

assert.equal(rows.length, 3);
assert.equal(rows[0].projectName, "项目A");
assert.deepEqual(rows[0].projectMembers, ["李四", "王五"]);

const plan = buildProjectImportPlan(rows, {
  existingProjects: [],
  existingUsers: [
    { id: "u1", name: "张三" },
    { id: "u2", name: "李四" },
    { id: "u3", name: "王五" },
    { id: "u4", name: "赵六" },
    { id: "u5", name: "钱七" },
  ],
  existingMemberships: [],
  existingPhases: [],
});

assert.equal(plan.summary.totalRows, 3);
assert.equal(plan.summary.importableCount, 3);
assert.equal(plan.summary.newProjectCount, 2);
assert.equal(plan.summary.errorCount, 0);
assert.equal(plan.items[1].willCreateProject, false);

const codeFirstPlan = buildProjectImportPlan(
  [
    {
      rowNumber: 2,
      projectNumber: "P-NEW",
      projectName: "项目A",
      projectLeader: "张三",
      projectMembers: ["李四"],
    },
  ],
  {
    existingProjects: [{ id: "p1", code: "P-OLD", name: "项目A" }],
    existingUsers: [
      { id: "u1", name: "张三" },
      { id: "u2", name: "李四" },
    ],
    existingMemberships: [],
    existingPhases: [],
  },
);

assert.equal(codeFirstPlan.summary.newProjectCount, 1);
assert.equal(codeFirstPlan.items[0].projectId, undefined);

console.log("import-project-members tests passed");
