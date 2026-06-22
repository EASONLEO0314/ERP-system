-- Remove the disabled AI feature surface from runtime data.
DELETE FROM "PermissionRule" WHERE "resource" = 'AI';

-- Drop historical AI data tables. These rows were approved for deletion.
DROP INDEX IF EXISTS "AiChatMessage_sessionId_createdAt_idx";
DROP INDEX IF EXISTS "AiChatSession_userId_updatedAt_idx";
DROP INDEX IF EXISTS "AiInsight_scope_scopeKey_key";
DROP INDEX IF EXISTS "AiInsight_expiresAt_idx";
DROP INDEX IF EXISTS "AiUsageLog_userId_date_key";

DROP TABLE IF EXISTS "AiChatMessage";
DROP TABLE IF EXISTS "AiChatSession";
DROP TABLE IF EXISTS "AiUsageLog";
DROP TABLE IF EXISTS "AiInsight";
