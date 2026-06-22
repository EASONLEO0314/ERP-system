import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const files = {
  analytics: "components/analytics/analytics-dashboard.tsx",
  projectPage: "app/(dashboard)/projects/[id]/page.tsx",
  projectManager: "components/projects/project-manager.tsx",
  contextualNav: "lib/contextual-nav.ts",
  permissionConfig: "lib/permission-template-config.ts",
  permissionManager: "components/settings/permission-template-manager.tsx",
  config: "lib/config.ts",
  envExample: ".env.example",
  schema: "prisma/schema.prisma",
};

const read = (path: string) => readFileSync(path, "utf8");

assert.doesNotMatch(read(files.analytics), /AiAssistantSheet|ai-assistant-sheet|AI 助手|AI 团队助手/);
assert.doesNotMatch(read(files.projectPage), /getCachedProjectBrief|lib\/actions\/ai|cachedBrief/);
assert.doesNotMatch(read(files.projectManager), /cachedBrief|ai-brief|AI 简报|AI 分析|AiInsightCard/);
assert.doesNotMatch(read(files.contextualNav), /ai-brief|AI 简报|AI 绠€鎶?/);
assert.doesNotMatch(read(files.permissionConfig), /PermissionResource\.AI|AI 功能|AI 鍔熻兘/);
assert.doesNotMatch(read(files.permissionManager), /AI:\s*\[|使用 AI|浣跨敤 AI/);
assert.doesNotMatch(read(files.config), /DEEPSEEK|AI_DAILY_LIMIT_PER_USER|AI_INSIGHT_TTL_HOURS/);
assert.doesNotMatch(read(files.envExample), /DEEPSEEK|AI_DAILY_LIMIT_PER_USER|AI_INSIGHT_TTL_HOURS/);

assert.equal(existsSync("components/insights/ai-assistant-sheet.tsx"), false);
assert.equal(existsSync("components/insights/ai-insight-card.tsx"), false);
assert.equal(existsSync("lib/actions/ai.ts"), false);
assert.equal(existsSync("lib/actions/ai-chat.ts"), false);
assert.equal(existsSync("lib/ai"), false);

assert.doesNotMatch(read(files.schema), /\bAI\b/);
assert.doesNotMatch(read(files.schema), /model AiInsight/);
assert.doesNotMatch(read(files.schema), /model AiUsageLog/);
assert.doesNotMatch(read(files.schema), /model AiChatSession/);
assert.doesNotMatch(read(files.schema), /model AiChatMessage/);
assert.doesNotMatch(read(files.schema), /aiChatSessions|aiUsageLogs/);

console.log("ai removal contract tests passed");
