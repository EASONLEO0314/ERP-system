ALTER TABLE "Customer"
  ADD COLUMN "invoiceTitle" TEXT,
  ADD COLUMN "invoiceAccount" TEXT,
  ADD COLUMN "invoiceBank" TEXT,
  ADD COLUMN "taxId" TEXT,
  ADD COLUMN "address" TEXT,
  ADD COLUMN "phone" TEXT;

CREATE TABLE "Supplier" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "bankAccountName" TEXT,
  "bankAccountNumber" TEXT,
  "bankName" TEXT,
  "address" TEXT,
  "contactName" TEXT,
  "phone" TEXT,
  "companyEntity" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);
