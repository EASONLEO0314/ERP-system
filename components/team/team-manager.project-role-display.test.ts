import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const teamManager = readFileSync("components/team/team-manager.tsx", "utf8");
const teamActions = readFileSync("lib/actions/team.ts", "utf8");

assert.doesNotMatch(teamManager, /\(\{p\.projectRole\}\)/);
assert.doesNotMatch(teamManager, /p\.projectRole/);
assert.match(teamActions, /projectRole:\s*m\.projectRole\.name/);

console.log("team manager project role display test passed");
