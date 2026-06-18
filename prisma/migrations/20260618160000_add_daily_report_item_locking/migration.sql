-- Additive migration: existing daily report items remain manual and unlocked.
ALTER TABLE "DailyReportItem" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'MANUAL';
ALTER TABLE "DailyReportItem" ADD COLUMN "locked" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "DailyReportItem" ADD COLUMN "lockedReason" TEXT;
ALTER TABLE "DailyReportItem" ADD COLUMN "sourceRef" TEXT;

CREATE INDEX "DailyReportItem_source_locked_idx" ON "DailyReportItem"("source", "locked");
CREATE INDEX "DailyReportItem_sourceRef_idx" ON "DailyReportItem"("sourceRef");
