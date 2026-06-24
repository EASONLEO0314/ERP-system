ALTER TABLE "ProjectStageAttachment" ADD COLUMN "storageKey" TEXT;
ALTER TABLE "ProjectStageAttachment" ADD COLUMN "uploadedById" TEXT;
ALTER TABLE "ProjectStageAttachment" ADD COLUMN "uploadedAt" TIMESTAMP(3);

CREATE INDEX "ProjectStageAttachment_uploadedById_idx" ON "ProjectStageAttachment"("uploadedById");

ALTER TABLE "ProjectStageAttachment" ADD CONSTRAINT "ProjectStageAttachment_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
