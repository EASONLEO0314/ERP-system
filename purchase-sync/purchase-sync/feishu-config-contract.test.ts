import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const config = readFileSync("purchase-sync/purchase-sync/config.py", "utf8");
const sync = readFileSync("purchase-sync/purchase-sync/sync.py", "utf8");
const envExample = readFileSync(".env.example", "utf8");

assert.match(config, /def _load_env_files\(\):/);
assert.match(config, /current\s*=\s*Path\(__file__\)\.resolve\(\)/);
assert.match(config, /current\.parents/);
assert.match(config, /os\.environ\.setdefault/);
assert.match(config, /def has_feishu_credentials\(\):/);
assert.match(config, /FEISHU_APP_ID/);
assert.match(config, /FEISHU_APP_SECRET/);

assert.match(sync, /has_feishu_credentials/);
assert.match(sync, /FEISHU_APP_ID or FEISHU_APP_SECRET not configured/);
assert.match(sync, /return 0/);

assert.match(envExample, /FEISHU_APP_ID=""/);
assert.match(envExample, /FEISHU_APP_SECRET=""/);

console.log("feishu config contract tests passed");
