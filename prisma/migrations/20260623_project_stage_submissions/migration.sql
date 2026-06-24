ALTER TYPE "PhaseStatus" ADD VALUE IF NOT EXISTS 'APPROVED';
ALTER TYPE "PhaseStatus" ADD VALUE IF NOT EXISTS 'REJECTED';

CREATE TYPE "ProjectStageSubmissionStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

CREATE TABLE "ProjectStageSubmission" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "projectPhaseId" TEXT NOT NULL,
  "submitterId" TEXT NOT NULL,
  "approverId" TEXT,
  "status" "ProjectStageSubmissionStatus" NOT NULL DEFAULT 'PENDING',
  "description" TEXT,
  "rejectReason" TEXT,
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ProjectStageSubmission_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProjectStageAttachment" (
  "id" TEXT NOT NULL,
  "submissionId" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "fileUrl" TEXT NOT NULL,
  "fileSize" INTEGER,
  "mimeType" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProjectStageAttachment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ProjectStageSubmission_projectId_status_idx" ON "ProjectStageSubmission"("projectId", "status");
CREATE INDEX "ProjectStageSubmission_projectPhaseId_status_idx" ON "ProjectStageSubmission"("projectPhaseId", "status");
CREATE INDEX "ProjectStageSubmission_submitterId_idx" ON "ProjectStageSubmission"("submitterId");
CREATE INDEX "ProjectStageSubmission_approverId_idx" ON "ProjectStageSubmission"("approverId");
CREATE INDEX "ProjectStageAttachment_submissionId_idx" ON "ProjectStageAttachment"("submissionId");

ALTER TABLE "ProjectStageSubmission"
  ADD CONSTRAINT "ProjectStageSubmission_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProjectStageSubmission"
  ADD CONSTRAINT "ProjectStageSubmission_projectPhaseId_fkey"
  FOREIGN KEY ("projectPhaseId") REFERENCES "ProjectPhase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProjectStageSubmission"
  ADD CONSTRAINT "ProjectStageSubmission_submitterId_fkey"
  FOREIGN KEY ("submitterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ProjectStageSubmission"
  ADD CONSTRAINT "ProjectStageSubmission_approverId_fkey"
  FOREIGN KEY ("approverId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ProjectStageAttachment"
  ADD CONSTRAINT "ProjectStageAttachment_submissionId_fkey"
  FOREIGN KEY ("submissionId") REFERENCES "ProjectStageSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE;
