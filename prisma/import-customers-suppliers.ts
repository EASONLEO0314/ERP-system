import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as XLSX from "xlsx";
import { prisma } from "@/lib/prisma";

const DEFAULT_CUSTOMER_FILE = "C:\\Users\\刘都羿男\\Desktop\\客户信息表.xls";
const DEFAULT_SUPPLIER_FILE = "C:\\Users\\刘都羿男\\Desktop\\供应商信息表.xls";

type CustomerImportRow = {
  name: string;
  invoiceTitle: string;
  invoiceAccount: string;
  invoiceBank: string;
  taxId: string;
  address: string;
  contactName: string;
  phone: string;
};

type SupplierImportRow = {
  name: string;
  bankAccountName: string;
  bankAccountNumber: string;
  bankName: string;
  address: string;
  contactName: string;
  phone: string;
  companyEntity: string;
};

type ImportSummary = {
  created: number;
  updated: number;
  skipped: number;
};

function getArgValue(args: string[], name: string) {
  const index = args.indexOf(name);
  if (index < 0) return null;
  return args[index + 1] ?? null;
}

function readSheetRows(filePath: string) {
  if (!existsSync(filePath)) {
    throw new Error(`找不到文件：${filePath}`);
  }

  const workbook = XLSX.read(readFileSync(filePath), {
    type: "buffer",
    cellDates: false,
    raw: false,
  });
  const sheet = workbook.Sheets.Sheet1;
  if (!sheet) {
    throw new Error(`文件缺少 Sheet1：${filePath}`);
  }

  return XLSX.utils.sheet_to_json<string[]>(sheet, {
    header: 1,
    defval: "",
    raw: false,
  });
}

function text(value: unknown) {
  return String(value ?? "").trim();
}

function parseCustomers(filePath: string): CustomerImportRow[] {
  return readSheetRows(filePath)
    .slice(2)
    .map((row) => ({
      name: text(row[0]),
      invoiceTitle: text(row[1]),
      invoiceAccount: text(row[2]),
      invoiceBank: text(row[3]),
      taxId: text(row[4]),
      address: text(row[5]),
      contactName: text(row[6]),
      phone: text(row[7]),
    }));
}

function parseSuppliers(filePath: string): SupplierImportRow[] {
  return readSheetRows(filePath)
    .slice(2)
    .map((row) => ({
      name: text(row[0]),
      bankAccountName: text(row[1]),
      bankAccountNumber: text(row[2]),
      bankName: text(row[3]),
      address: text(row[4]),
      contactName: text(row[5]),
      phone: text(row[6]),
      companyEntity: text(row[7]),
    }));
}

async function importCustomers(rows: CustomerImportRow[]): Promise<ImportSummary> {
  const summary = { created: 0, updated: 0, skipped: 0 };

  for (const row of rows) {
    if (!row.name) {
      summary.skipped += 1;
      continue;
    }

    const existing = await prisma.customer.findFirst({ where: { name: row.name } });
    const data = {
      name: row.name,
      invoiceTitle: row.invoiceTitle || null,
      invoiceAccount: row.invoiceAccount || null,
      invoiceBank: row.invoiceBank || null,
      taxId: row.taxId || null,
      address: row.address || null,
      contactName: row.contactName || null,
      phone: row.phone || null,
    };

    if (existing) {
      await prisma.customer.update({
        where: { id: existing.id },
        data,
      });
      summary.updated += 1;
    } else {
      await prisma.customer.create({ data });
      summary.created += 1;
    }
  }

  return summary;
}

async function importSuppliers(rows: SupplierImportRow[]): Promise<ImportSummary> {
  const summary = { created: 0, updated: 0, skipped: 0 };

  for (const row of rows) {
    if (!row.name) {
      summary.skipped += 1;
      continue;
    }

    const existing = await prisma.supplier.findFirst({ where: { name: row.name } });
    const data = {
      name: row.name,
      bankAccountName: row.bankAccountName || null,
      bankAccountNumber: row.bankAccountNumber || null,
      bankName: row.bankName || null,
      address: row.address || null,
      contactName: row.contactName || null,
      phone: row.phone || null,
      companyEntity: row.companyEntity || null,
    };

    if (existing) {
      await prisma.supplier.update({
        where: { id: existing.id },
        data,
      });
      summary.updated += 1;
    } else {
      await prisma.supplier.create({ data });
      summary.created += 1;
    }
  }

  return summary;
}

async function main() {
  const args = process.argv.slice(2);
  const customerFile = resolve(
    getArgValue(args, "--customers") ?? DEFAULT_CUSTOMER_FILE,
  );
  const supplierFile = resolve(
    getArgValue(args, "--suppliers") ?? DEFAULT_SUPPLIER_FILE,
  );

  const customerRows = parseCustomers(customerFile);
  const supplierRows = parseSuppliers(supplierFile);

  const [customerSummary, supplierSummary] = await Promise.all([
    importCustomers(customerRows),
    importSuppliers(supplierRows),
  ]);

  console.log(
    JSON.stringify(
      {
        customers: {
          sourceFile: customerFile,
          sourceRows: customerRows.length,
          ...customerSummary,
        },
        suppliers: {
          sourceFile: supplierFile,
          sourceRows: supplierRows.length,
          ...supplierSummary,
        },
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
