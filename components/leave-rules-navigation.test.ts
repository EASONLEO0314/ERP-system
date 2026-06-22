import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const navigation = readFileSync("lib/navigation.ts", "utf8");
const layout = readFileSync("app/(dashboard)/layout.tsx", "utf8");
const page = readFileSync("app/(dashboard)/settings/leave-rules/page.tsx", "utf8");

assert.match(navigation, /title:\s*"假勤管理"/);
assert.match(navigation, /href:\s*"\/settings\/leave-rules"/);
assert.match(navigation, /href:\s*"\/settings\/annual-leave-rules"/);
assert.match(navigation, /href:\s*"\/settings\/sick-leave-rules"/);
assert.match(navigation, /href:\s*"\/hr\/annual-leave-management"/);
assert.match(navigation, /relatedHrefs/);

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
