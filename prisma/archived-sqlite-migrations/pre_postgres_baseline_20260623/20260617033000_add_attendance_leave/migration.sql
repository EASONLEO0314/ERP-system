-- CreateTable
CREATE TABLE "LeaveBalance" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "leaveType" TEXT NOT NULL,
    "balanceHours" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "LeaveBalance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LeaveUsageRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "leaveType" TEXT NOT NULL,
    "startTime" DATETIME NOT NULL,
    "endTime" DATETIME NOT NULL,
    "hours" REAL NOT NULL,
    "source" TEXT NOT NULL,
    "approvalStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "sourceRef" TEXT,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "LeaveUsageRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LeaveGrantRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "leaveType" TEXT NOT NULL,
    "hours" REAL NOT NULL,
    "source" TEXT NOT NULL,
    "approvalStatus" TEXT NOT NULL DEFAULT 'APPROVED',
    "sourceRef" TEXT,
    "note" TEXT,
    "effectiveAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "LeaveGrantRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "LeaveBalance_userId_leaveType_key" ON "LeaveBalance"("userId", "leaveType");

-- CreateIndex
CREATE INDEX "LeaveBalance_leaveType_idx" ON "LeaveBalance"("leaveType");

-- CreateIndex
CREATE INDEX "LeaveUsageRecord_userId_startTime_idx" ON "LeaveUsageRecord"("userId", "startTime");

-- CreateIndex
CREATE INDEX "LeaveUsageRecord_leaveType_approvalStatus_idx" ON "LeaveUsageRecord"("leaveType", "approvalStatus");

-- CreateIndex
CREATE INDEX "LeaveUsageRecord_source_sourceRef_idx" ON "LeaveUsageRecord"("source", "sourceRef");

-- CreateIndex
CREATE INDEX "LeaveGrantRecord_userId_effectiveAt_idx" ON "LeaveGrantRecord"("userId", "effectiveAt");

-- CreateIndex
CREATE INDEX "LeaveGrantRecord_leaveType_approvalStatus_idx" ON "LeaveGrantRecord"("leaveType", "approvalStatus");

-- CreateIndex
CREATE INDEX "LeaveGrantRecord_source_sourceRef_idx" ON "LeaveGrantRecord"("source", "sourceRef");
