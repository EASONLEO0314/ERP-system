CREATE TYPE "WeeklyConfirmationSource" AS ENUM ('EMPLOYEE_MANUAL', 'LEADER_MANUAL', 'SYSTEM_AUTO');
CREATE TYPE "WeeklyWorkHourOverrideScope" AS ENUM ('GLOBAL', 'USER');

ALTER TABLE "WeeklyHoursReview"
  ADD COLUMN "confirmedBy" TEXT,
  ADD COLUMN "confirmationSource" "WeeklyConfirmationSource";

CREATE TABLE "WeeklyWorkHourOverride" (
  "id" TEXT NOT NULL,
  "scope" "WeeklyWorkHourOverrideScope" NOT NULL,
  "userId" TEXT,
  "weekStart" TIMESTAMP(3) NOT NULL,
  "standardWeeklyHours" DOUBLE PRECISION NOT NULL,
  "reason" TEXT NOT NULL,
  "createdById" TEXT NOT NULL,
  "updatedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WeeklyWorkHourOverride_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "WeeklyWorkHourOverride_scope_weekStart_idx" ON "WeeklyWorkHourOverride"("scope", "weekStart");
CREATE INDEX "WeeklyWorkHourOverride_userId_weekStart_idx" ON "WeeklyWorkHourOverride"("userId", "weekStart");
CREATE INDEX "WeeklyWorkHourOverride_createdById_idx" ON "WeeklyWorkHourOverride"("createdById");
CREATE INDEX "WeeklyWorkHourOverride_updatedById_idx" ON "WeeklyWorkHourOverride"("updatedById");

CREATE UNIQUE INDEX "WeeklyWorkHourOverride_global_weekStart_key"
  ON "WeeklyWorkHourOverride"("weekStart")
  WHERE "scope" = 'GLOBAL';

CREATE UNIQUE INDEX "WeeklyWorkHourOverride_user_weekStart_key"
  ON "WeeklyWorkHourOverride"("userId", "weekStart")
  WHERE "scope" = 'USER';
