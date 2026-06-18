import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sidebar = readFileSync("components/app-sidebar.tsx", "utf8");
const layout = readFileSync("app/(dashboard)/layout.tsx", "utf8");
const page = readFileSync("app/(dashboard)/settings/leave-rules/page.tsx", "utf8");

assert.match(sidebar, /title:\s*"假勤管理"/);
assert.match(sidebar, /href:\s*"\/settings\/leave-rules"/);
assert.match(sidebar, /relatedHrefs/);
assert.doesNotMatch(sidebar, /title:\s*"年假规则"/);
assert.doesNotMatch(sidebar, /title:\s*"病假规则"/);

assert.match(layout, /canManageUsers \? "\/settings\/leave-rules"/);
assert.match(layout, /canManageUsers \? "\/settings\/annual-leave-rules"/);
assert.match(layout, /canManageUsers \? "\/settings\/sick-leave-rules"/);
assert.match(layout, /canManageUsers \? "\/hr\/annual-leave-management"/);

assert.match(page, /年假规则配置/);
assert.match(page, /病假规则配置/);
assert.match(page, /假期余额管理/);
assert.match(page, /\/settings\/annual-leave-rules/);
assert.match(page, /\/settings\/sick-leave-rules/);
assert.match(page, /\/hr\/annual-leave-management/);

console.log("leave rules navigation tests passed");
