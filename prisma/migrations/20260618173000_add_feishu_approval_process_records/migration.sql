-- CreateTable
CREATE TABLE "FeishuApprovalProcessRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "approvalType" TEXT NOT NULL,
    "sourceInstanceId" TEXT NOT NULL,
    "sourceSerialNumber" TEXT,
    "applicantId" TEXT,
    "matchedUserId" TEXT,
    "processStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "processError" TEXT,
    "processedAt" DATETIME,
    "linkedLeaveRecordId" TEXT,
    "linkedReportItemId" TEXT,
    "linkedBalanceLedgerId" TEXT,
    "rawDetailSnapshot" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "FeishuApprovalProcessRecord_sourceInstanceId_key" ON "FeishuApprovalProcessRecord"("sourceInstanceId");

-- CreateIndex
CREATE INDEX "FeishuApprovalProcessRecord_approvalType_processStatus_idx" ON "FeishuApprovalProcessRecord"("approvalType", "processStatus");

-- CreateIndex
CREATE INDEX "FeishuApprovalProcessRecord_matchedUserId_idx" ON "FeishuApprovalProcessRecord"("matchedUserId");

-- CreateIndex
CREATE INDEX "FeishuApprovalProcessRecord_sourceSerialNumber_idx" ON "FeishuApprovalProcessRecord"("sourceSerialNumber");
