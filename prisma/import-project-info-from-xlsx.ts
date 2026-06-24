import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as XLSX from "xlsx";
import { prisma } from "@/lib/prisma";

const DEFAULT_FILE = "C:\\Users\\刘都羿男\\Desktop\\项目信息收集表.xlsx";
const SHEET_NAME = "日报系统_项目信息收集表";

type ProjectInfoRow = {
  externalProjectName: string;
  systemProjectNames: string[];
  customerName: string;
  ownerNames: string[];
  customerType: string;
  requirementClarity: string;
  budgetStatus: string;
  salesStage: string;
  horizontalStatus: string;
};

type ImportSummary = {
  sourceFile: string;
  totalRows: number;
  updatedProjectCount: number;
  unmatchedProjectCount: number;
  unmatchedProjects: string[];
  customerMatchedCount: number;
  customerUnmatched: string[];
  leaderUpdatedProjectCount: number;
  leaderUnchangedProjectCount: number;
  leaderEmptySkippedProjectCount: number;
  unmatchedLeaderNames: string[];
  addedProjectMemberCount: number;
};

function text(value: unknown) {
  return String(value ?? "").trim();
}

function getArgValue(args: string[], name: string) {
  const index = args.indexOf(name);
  if (index < 0) return null;
  return args[index + 1] ?? null;
}

function splitSystemProjectNames(value: string) {
  return value
    .split(/[,，]/)
    .map((name) => name.trim())
    .filter(Boolean);
}

function splitNames(value: string) {
  return value
    .split(/[,，]/)
    .map((name) => name.trim())
    .filter(Boolean);
}

function parseRows(filePath: string): ProjectInfoRow[] {
  if (!existsSync(filePath)) {
    throw new Error(`找不到文件：${filePath}`);
  }

  const workbook = XLSX.read(readFileSync(filePath), {
    type: "buffer",
    cellDates: false,
    raw: false,
  });
  const sheet = workbook.Sheets[SHEET_NAME];
  if (!sheet) {
    throw new Error(`找不到工作表：${SHEET_NAME}`);
  }

  const rows = XLSX.utils.sheet_to_json<string[]>(sheet, {
    header: 1,
    defval: "",
    raw: false,
  });
  const header = rows[0].map((cell) => text(cell));
  const index = new Map(header.map((name, i) => [name, i]));

  return rows
    .slice(1)
    .filter((row) => row.some((cell) => text(cell)))
    .map((row) => ({
      externalProjectName: text(row[index.get("项目名称") ?? -1]),
      systemProjectNames: splitSystemProjectNames(text(row[index.get("项目-系统") ?? -1])),
      customerName: text(row[index.get("客户") ?? -1]),
      ownerNames: splitNames(text(row[index.get("负责人") ?? -1])),
      customerType: text(row[index.get("客户类型") ?? -1]),
      requirementClarity: text(row[index.get("需求清晰度") ?? -1]),
      budgetStatus: text(row[index.get("客户预算状态") ?? -1]),
      salesStage: text(row[index.get("销售阶段") ?? -1]),
      horizontalStatus: text(row[index.get("横向状态") ?? -1]),
    }));
}

async function main() {
  const args = process.argv.slice(2);
  const filePath = resolve(getArgValue(args, "--file") ?? DEFAULT_FILE);
  const rows = parseRows(filePath);

  const projects = await prisma.project.findMany({
    select: { id: true, name: true, leaderId: true, categoryId: true },
  });
  const projectByName = new Map(projects.map((project) => [project.name, project]));
  const customers = await prisma.customer.findMany({
    select: { id: true, name: true },
  });
  const customerByName = new Map(customers.map((customer) => [customer.name, customer]));
  const users = await prisma.user.findMany({
    select: { id: true, name: true },
  });
  const userByName = new Map(users.map((user) => [user.name, user]));
  const defaultRoleByCategoryId = await getDefaultProjectRoleByCategoryId();

  const unmatchedProjects = new Set<string>();
  const customerUnmatched = new Set<string>();
  const unmatchedLeaderNames = new Set<string>();
  const updatedProjectIds = new Set<string>();
  const leaderUpdatedProjectIds = new Set<string>();
  const leaderUnchangedProjectIds = new Set<string>();
  let leaderEmptySkippedProjectCount = 0;
  let addedProjectMemberCount = 0;
  let customerMatchedCount = 0;

  for (const row of rows) {
    const customer = row.customerName ? customerByName.get(row.customerName) : null;
    if (row.customerName && customer) {
      customerMatchedCount += 1;
    }
    if (row.customerName && !customer) {
      customerUnmatched.add(row.customerName);
    }

    for (const systemProjectName of row.systemProjectNames) {
      const project = projectByName.get(systemProjectName);
      if (!project) {
        unmatchedProjects.add(systemProjectName);
        continue;
      }

      const matchedOwnerUsers = row.ownerNames
        .map((name) => {
          const user = userByName.get(name);
          if (!user) unmatchedLeaderNames.add(name);
          return user;
        })
        .filter((user): user is { id: string; name: string } => Boolean(user));
      const primaryLeader = matchedOwnerUsers[0] ?? null;
      const leaderId = primaryLeader?.id ?? project.leaderId;
      if (row.ownerNames.length === 0) {
        leaderEmptySkippedProjectCount += 1;
      } else if (primaryLeader && primaryLeader.id !== project.leaderId) {
        leaderUpdatedProjectIds.add(project.id);
      } else if (primaryLeader) {
        leaderUnchangedProjectIds.add(project.id);
      }

      await prisma.project.update({
        where: { id: project.id },
        data: {
          leaderId,
          externalProjectName: row.externalProjectName || null,
          customerNameSnapshot: row.customerName || null,
          customerType: row.customerType || null,
          requirementClarity: row.requirementClarity || null,
          budgetStatus: row.budgetStatus || null,
          salesStage: row.salesStage || null,
          horizontalStatus: row.horizontalStatus || null,
          ...(customer ? { customerId: customer.id } : {}),
        },
      });
      updatedProjectIds.add(project.id);

      const roleId = defaultRoleByCategoryId.get(project.categoryId);
      if (roleId) {
        for (const user of matchedOwnerUsers.slice(1)) {
          const existingMember = await prisma.projectMember.findUnique({
            where: { projectId_userId: { projectId: project.id, userId: user.id } },
            select: { id: true },
          });
          if (existingMember) continue;
          await prisma.projectMember.create({
            data: {
              projectId: project.id,
              userId: user.id,
              projectRoleId: roleId,
            },
          });
          addedProjectMemberCount += 1;
        }
      }
    }
  }

  const summary: ImportSummary = {
    sourceFile: filePath,
    totalRows: rows.length,
    updatedProjectCount: updatedProjectIds.size,
    unmatchedProjectCount: unmatchedProjects.size,
    unmatchedProjects: Array.from(unmatchedProjects).sort(),
    customerMatchedCount,
    customerUnmatched: Array.from(customerUnmatched).sort(),
    leaderUpdatedProjectCount: leaderUpdatedProjectIds.size,
    leaderUnchangedProjectCount: leaderUnchangedProjectIds.size,
    leaderEmptySkippedProjectCount,
    unmatchedLeaderNames: Array.from(unmatchedLeaderNames).sort(),
    addedProjectMemberCount,
  };

  console.log(JSON.stringify(summary, null, 2));
}

async function getDefaultProjectRoleByCategoryId() {
  const categories = await prisma.projectCategory.findMany({
    select: { id: true },
  });
  const roleByCategoryId = new Map<string, string>();

  for (const category of categories) {
    const categoryRole = await prisma.projectRoleCategory.findFirst({
      where: { categoryId: category.id, ProjectRole: { enabled: true } },
      orderBy: [{ isDefault: "desc" }, { sort: "asc" }],
      select: { projectRoleId: true },
    });
    if (categoryRole) {
      roleByCategoryId.set(category.id, categoryRole.projectRoleId);
    }
  }

  const fallbackRole = await prisma.projectRole.findFirst({
    where: { enabled: true },
    orderBy: [{ isDefault: "desc" }, { sort: "asc" }],
    select: { id: true },
  });

  if (fallbackRole) {
    for (const category of categories) {
      if (!roleByCategoryId.has(category.id)) {
        roleByCategoryId.set(category.id, fallbackRole.id);
      }
    }
  }

  return roleByCategoryId;
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
