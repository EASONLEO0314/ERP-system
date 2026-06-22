import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const navigation = readFileSync("lib/navigation.ts", "utf8");
const sidebar = readFileSync("components/app-sidebar.tsx", "utf8");
const mobile = readFileSync("components/mobile-nav.tsx", "utf8");
const layout = readFileSync("app/(dashboard)/layout.tsx", "utf8");

assert.match(navigation, /export const navigationSections/);
assert.match(navigation, /日报中心/);
assert.match(navigation, /项目管理/);
assert.match(navigation, /客户管理/);
assert.match(navigation, /薪资管理/);
assert.match(navigation, /假勤管理/);
assert.match(navigation, /审批中心/);
assert.match(navigation, /系统设置/);

assert.match(navigation, /href:\s*"\/reports\/new"/);
assert.match(navigation, /href:\s*"\/reports\/mine"/);
assert.match(navigation, /href:\s*"\/reports\/mine\/weekly-confirmation"/);
assert.match(navigation, /href:\s*"\/settings\/annual-leave-rules"/);
assert.match(navigation, /href:\s*"\/settings\/sick-leave-rules"/);
assert.match(navigation, /href:\s*"\/hr\/annual-leave-management"/);
assert.match(navigation, /href:\s*"\/settings\/salary-rules"/);
assert.match(navigation, /href:\s*"\/settings\/employee-pay-rules"/);
assert.match(navigation, /href:\s*"\/categories"/);

assert.match(sidebar, /getVisibleNavigationSections/);
assert.match(sidebar, /SidebarSection/);
assert.match(sidebar, /useState/);
assert.match(sidebar, /getDefaultExpandedSections/);
assert.match(sidebar, /toggleSection/);
assert.match(sidebar, /ChevronDown/);
assert.match(sidebar, /ChevronRight/);
assert.match(sidebar, /aria-expanded/);
assert.doesNotMatch(sidebar, /const navItems/);

assert.match(mobile, /getMobileNavigationItems/);
assert.doesNotMatch(mobile, /const items = \[/);

assert.match(layout, /PermissionResource\.APPROVAL/);
assert.match(layout, /canViewApprovals \? "\/approvals"/);
assert.match(layout, /canManageUsers \? "\/settings\/salary-rules"/);
assert.match(layout, /user\.role === SystemRole\.SUPER_ADMIN \? "\/settings\/employee-pay-rules"/);
assert.match(layout, /canFillReports \? "\/reports\/mine\/weekly-confirmation"/);

console.log("navigation structure contract test passed");
