ALTER TABLE "PhaseTemplate"
  ADD COLUMN "stageGoal" TEXT,
  ADD COLUMN "nextStageGoal" TEXT,
  ADD COLUMN "deliverables" TEXT,
  ADD COLUMN "arResponsibilities" TEXT,
  ADD COLUMN "collaborativeRoles" TEXT,
  ADD COLUMN "companyExperienceTemplate" TEXT;

ALTER TABLE "ProjectPhase"
  ADD COLUMN "stageGoal" TEXT,
  ADD COLUMN "nextStageGoal" TEXT,
  ADD COLUMN "deliverables" TEXT,
  ADD COLUMN "arResponsibilities" TEXT,
  ADD COLUMN "collaborativeRoles" TEXT,
  ADD COLUMN "companyExperienceNotes" TEXT;

CREATE UNIQUE INDEX "ProjectPhase_projectId_phaseCode_key" ON "ProjectPhase"("projectId", "phaseCode");
