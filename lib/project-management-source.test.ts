import assert from "node:assert/strict";
import {
  buildProjectManagementScope,
  parseProjectManagementCsv,
} from "./project-management-source";

const csv = [
  "项目编号,项目名称（汇总表）,项目负责人,项目分类,项目阶段,项目人员,子阶段,开始日期,结束日期,状态",
  "P-1,项目A,张三,研发,开发阶段,\"李四,王五\",,2026-01-01,,进行中",
  "P-1,项目A,张三,研发,测试阶段,李四,,,",
  ",项目B,赵六,业务,,钱七,,,",
].join("\n");

const source = parseProjectManagementCsv(csv);

assert.deepEqual(source.projectNames, ["项目A", "项目B"]);
assert.deepEqual(source.categoryNames, ["研发", "业务"]);
assert.equal(source.projects[0].members.includes("张三"), true);
assert.deepEqual(source.projects[0].phases, ["开发阶段", "测试阶段"]);

const scope = buildProjectManagementScope(source);
assert.deepEqual(scope.projectNameIn, ["项目A", "项目B"]);
assert.deepEqual(scope.categoryNameIn, ["研发", "业务"]);

console.log("project-management-source tests passed");
