import assert from "node:assert/strict";
import { parseBusinessStageTemplateRows } from "./import-business-project-stages-from-xlsx";

const rows = [
  ["标题"],
  ["说明"],
  [],
  [
    "阶段",
    "名称",
    "阶段目标/需求清晰度",
    "进入下一阶段的目标",
    "阶段交付物",
    "A/R主责分工",
    "C协同角色",
    "公司经验：调用→新增沉淀",
  ],
  ["S0", "目标客户", "S0目标", "S0下一步", "S0交付", "S0分工", "S0协同", "S0经验"],
  ["S1", "已触达", "目标", "下一步", "交付物", "主责", "协同", "经验模板"],
  ["S12", "售后/续约", "目标12", "下一步12", "交付物12", "主责12", "协同12", "经验模板12"],
];

const templates = parseBusinessStageTemplateRows(rows);

assert.deepEqual(
  templates.map((template) => template.phaseCode),
  ["S1", "S12"],
);
assert.equal(templates[0].phaseName, "已触达");
assert.equal(templates[0].stageGoal, "目标");
assert.equal(templates[0].nextStageGoal, "下一步");
assert.equal(templates[0].deliverables, "交付物");
assert.equal(templates[0].arResponsibilities, "主责");
assert.equal(templates[0].collaborativeRoles, "协同");
assert.equal(templates[0].companyExperienceTemplate, "经验模板");
assert.equal(templates[0].companyExperienceNotes, "");

console.log("business stage template parser tests passed");
