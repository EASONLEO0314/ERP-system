import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const config = readFileSync("purchase-sync/purchase-sync/config.py", "utf8");
const sync = readFileSync("purchase-sync/purchase-sync/sync.py", "utf8");
const app = readFileSync("purchase-sync/purchase-sync/app.py", "utf8");

assert.match(config, /OVERTIME_APPROVAL_CODE\s*=\s*os\.getenv\("OVERTIME_APPROVAL_CODE"/);

assert.match(sync, /OVERTIME_APPROVAL_CODE/);
assert.match(sync, /def sync_overtime\(\):/);
assert.match(sync, /return _sync_type\("overtime", OVERTIME_APPROVAL_CODE, _handle_overtime\)/);
assert.match(sync, /def _handle_overtime\(client, inst\):/);
assert.match(sync, /"overtime": sync_overtime\(\)/);
assert.match(sync, /if not approval_code:/);

assert.match(app, /"overtime"/);

console.log("overtime sync contract tests passed");
