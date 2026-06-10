/**
 * 从 prisma/data/项目人员表.xlsx 导入人员、项目、部门、日报。
 * 不会清空现有数据库，仅 upsert / 增量更新。
 */
import bcrypt from "bcrypt";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";
import { ProjectStatus, SystemRole, UserStatus } from "@prisma/client";
import * as XLSX from "xlsx";
import { prisma } from "@/lib/prisma";

const DEFAULT_FILE = resolve(process.cwd(), "prisma/data/项目人员表.xlsx");
const DEFAULT_PASSWORD = process.env.IMPORT_DEFAULT_PASSWORD ?? "ChangeMe123!";

type PersonnelRow = {
  projectId: string;
  leader: string;
  category: string;
  phase: string;
  members: string[];
};

type RawReportRow = {
  人员: string;
  分类: string;
  日期: Date | number | string;
  状态: string;
  项目名称: string | number;
  项目负责人: string;
  工时: number;
  项目阶段: string;
  直属上级: string;
};

function stripAt(value: unknown): string {
  return String(value ?? "")
    .replace(/^@+/, "")
    .trim();
}

function parseAtList(value: unknown): string[] {
  const text = String(value ?? "").trim();
  if (!text) return [];
  return text
    .split("@")
    .map((part) => part.trim())
    .filter(Boolean);
}

function toUsername(name: string, used: Set<string>): string {
  const base =
    name
      .toLowerCase()
      .replace(/\s+/g, "")
      .replace(/[^a-z0-9\u4e00-\u9fff]/g, "") || "user";
  let candidate = base;
  let index = 1;
  while (used.has(candidate)) {
    candidate = `${base}${index}`;
    index += 1;
  }
  used.add(candidate);
  return candidate;
}

function excelDateToJs(value: unknown): Date | null {
  if (value instanceof Date) return value;
  if (typeof value === "number") {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (!parsed) return null;
    return new Date(parsed.y, parsed.m - 1, parsed.d);
  }
  const text = String(value ?? "").trim();
  if (!text) return null;
  const d = new Date(text);
  return Number.isNaN(d.getTime()) ? null : d;
}

function mapWorkStatusName(status: string): string {
  const s = status.trim();
  if (s === "坐班" || s === "线下办公") return "线下办公";
  if (s === "居家办公") return "居家办公";
  if (s === "出差") return "出差";
  if (s === "请假" || s.includes("假")) return "请假";
  if (s === "驻场") return "驻场";
  if (s === "实验室坐班") return "实验室坐班";
  return "线下办公";
}

function parsePersonnelSheet(workbook: XLSX.WorkBook): PersonnelRow[] {
  const sheet = workbook.Sheets["项目人员表"];
  if (!sheet) throw new Error("未找到工作表「项目人员表」");

  const rows = XLSX.utils.sheet_to_json<(string | number)[]>(sheet, {
    header: 1,
    defval: "",
  });

  const result: PersonnelRow[] = [];
  for (const row of rows) {
    const projectId = String(row[1] ?? "").trim();
    const leader = stripAt(row[2]);
    if (!projectId || !leader) continue;

    result.push({
      projectId,
      leader,
      category: String(row[3] ?? "").trim(),
      phase: String(row[4] ?? "").trim(),
      members: parseAtList(row[5]),
    });
  }
  return result;
}

function parseRawSheet(workbook: XLSX.WorkBook): RawReportRow[] {
  const sheet = workbook.Sheets["日报统计RAW"];
  if (!sheet) return [];

  return XLSX.utils.sheet_to_json<RawReportRow>(sheet, {
    raw: false,
    dateNF: "yyyy-mm-dd",
  });
}

async function ensureDepartment(name: string | null) {
  if (!name?.trim()) return null;
  const dept = await prisma.department.upsert({
    where: { name: name.trim() },
    create: { name: name.trim() },
    update: {},
  });
  return dept.id;
}

async function upsertUserByName(
  name: string,
  systemRole: SystemRole,
  departmentName: string | null,
  passwordHash: string,
  usedUsernames: Set<string>,
) {
  const departmentId = await ensureDepartment(departmentName);
  const existing = await prisma.user.findFirst({ where: { name } });
  if (existing) {
    return prisma.user.update({
      where: { id: existing.id },
      data: {
        systemRole:
          existing.systemRole === SystemRole.SUPER_ADMIN ? SystemRole.SUPER_ADMIN : systemRole,
        departmentId: departmentId ?? existing.departmentId,
      },
    });
  }

  const username = toUsername(name, usedUsernames);
  return prisma.user.create({
    data: {
      username,
      name,
      systemRole,
      departmentId,
      passwordHash,
      status: UserStatus.ACTIVE,
    },
  });
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const importReports = args.includes("--reports");
  const filePath =
    args.includes("--file")
      ? resolve(process.cwd(), args[args.indexOf("--file") + 1] ?? DEFAULT_FILE)
      : DEFAULT_FILE;

  if (!existsSync(filePath)) {
    throw new Error(`找不到 Excel 文件：${filePath}`);
  }

  console.log(`读取：${filePath}`);
  const workbook = XLSX.read(readFileSync(filePath), { type: "buffer", cellDates: true });
  const personnelRows = parsePersonnelSheet(workbook);
  const rawRows = parseRawSheet(workbook);

  const rndCategory = await prisma.projectCategory.findFirst({ where: { name: "研发" } });
  const defaultCategoryId = rndCategory?.id;
  const defaultRole = await prisma.projectRole.findFirst({ where: { name: "FDE" } });
  const leaderRole = await prisma.projectRole.findFirst({
    where: { name: "解决方案负责人" },
  });
  const workStatusMap = new Map(
    (await prisma.workStatus.findMany()).map((ws) => [ws.name, ws.id]),
  );

  if (!defaultCategoryId || !defaultRole || !leaderRole) {
    throw new Error("请先运行 SEED_DEMO=1 npm run db:seed 或确保字典表已初始化");
  }

  const leaderNames = new Set<string>();
  const memberNames = new Set<string>();
  const deptLeaderByPerson = new Map<string, Map<string, number>>();

  for (const row of personnelRows) {
    leaderNames.add(row.leader);
    for (const member of row.members) memberNames.add(member);
  }

  for (const row of rawRows) {
    const person = String(row.人员 ?? "").trim();
    if (person) memberNames.add(person);
    const leader = stripAt(row.项目负责人);
    if (leader) leaderNames.add(leader);
    const manager = parseAtList(row.直属上级)[0];
    if (person && manager) {
      const counts = deptLeaderByPerson.get(person) ?? new Map<string, number>();
      counts.set(manager, (counts.get(manager) ?? 0) + 1);
      deptLeaderByPerson.set(person, counts);
    }
  }

  const projectMap = new Map<
    string,
    { leader: string; category: string; phases: Set<string>; members: Set<string> }
  >();

  for (const row of personnelRows) {
    let entry = projectMap.get(row.projectId);
    if (!entry) {
      entry = {
        leader: row.leader,
        category: row.category,
        phases: new Set<string>(),
        members: new Set<string>(),
      };
      projectMap.set(row.projectId, entry);
    }
    if (row.phase) entry.phases.add(row.phase);
    if (row.category) entry.category = entry.category || row.category;
    entry.leader = entry.leader || row.leader;
    for (const member of [...row.members, row.leader]) {
      entry.members.add(member);
    }
  }

  console.log(
    `解析完成：项目 ${projectMap.size} 个，负责人 ${leaderNames.size} 人，成员 ${memberNames.size} 人，日报 ${rawRows.length} 条`,
  );

  if (dryRun) {
    console.log("dry-run 模式，未写入数据库。");
    return;
  }

  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, 12);
  const usedUsernames = new Set(
    (await prisma.user.findMany({ select: { username: true } })).map((u) => u.username),
  );
  const userIdByName = new Map<string, string>();

  for (const leader of leaderNames) {
    const user = await upsertUserByName(leader, SystemRole.LEADER, null, passwordHash, usedUsernames);
    userIdByName.set(leader, user.id);
  }

  for (const member of memberNames) {
    if (userIdByName.has(member)) continue;
    const deptName =
      personnelRows.find((row) => row.members.includes(member))?.category ??
      rawRows.find((row) => row.人员 === member)?.分类 ??
      null;
    const user = await upsertUserByName(
      member,
      SystemRole.MEMBER,
      deptName ? String(deptName) : null,
      passwordHash,
      usedUsernames,
    );
    userIdByName.set(member, user.id);
  }

  // 直属上级 → 部门负责人（按成员所在部门设置 leaderId）
  for (const [person, counts] of deptLeaderByPerson.entries()) {
    const personId = userIdByName.get(person);
    if (!personId) continue;

    let topManager: string | null = null;
    let topCount = 0;
    for (const [manager, count] of counts.entries()) {
      if (count > topCount) {
        topManager = manager;
        topCount = count;
      }
    }

    const managerId = topManager ? userIdByName.get(topManager) : undefined;
    if (!managerId || managerId === personId) continue;

    const personUser = await prisma.user.findUnique({
      where: { id: personId },
      select: { departmentId: true },
    });
    if (personUser?.departmentId) {
      await prisma.department.update({
        where: { id: personUser.departmentId },
        data: { leaderId: managerId },
      });
    }
  }

  for (const [projectCode, info] of projectMap.entries()) {
    const leaderId = userIdByName.get(info.leader);
    if (!leaderId) continue;

    const description = `${info.category}${info.phases.size ? ` / ${[...info.phases].join("、")}` : ""}`;
    const year = new Date().getFullYear();

    const project = await prisma.project.upsert({
      where: { code: projectCode },
      create: {
        code: projectCode,
        name: `项目 ${projectCode}`,
        description,
        leaderId,
        categoryId: defaultCategoryId,
        status: ProjectStatus.ACTIVE,
        startDate: new Date(year, 0, 1),
        endDate: new Date(year, 11, 31),
      },
      update: {
        name: `项目 ${projectCode}`,
        description,
        leaderId,
      },
    });

    await prisma.projectMember.upsert({
      where: { projectId_userId: { projectId: project.id, userId: leaderId } },
      create: {
        projectId: project.id,
        userId: leaderId,
        projectRoleId: leaderRole.id,
      },
      update: { projectRoleId: leaderRole.id },
    });

    for (const memberName of info.members) {
      const userId = userIdByName.get(memberName);
      if (!userId || userId === leaderId) continue;
      await prisma.projectMember.upsert({
        where: { projectId_userId: { projectId: project.id, userId } },
        create: {
          projectId: project.id,
          userId,
          projectRoleId: defaultRole.id,
        },
        update: {},
      });
    }
  }

  if (importReports && rawRows.length > 0) {
    let imported = 0;
    for (const row of rawRows) {
      const person = String(row.人员 ?? "").trim();
      const projectCode = String(row.项目名称 ?? "").trim();
      const userId = userIdByName.get(person);
      if (!userId || !projectCode) continue;

      const project = await prisma.project.findUnique({ where: { code: projectCode } });
      if (!project) continue;

      const reportDate = excelDateToJs(row.日期);
      if (!reportDate) continue;

      const wsName = mapWorkStatusName(String(row.状态 ?? ""));
      let workStatusId = workStatusMap.get(wsName);
      if (!workStatusId) {
        const created = await prisma.workStatus.create({
          data: { name: wsName, countHours: wsName !== "请假", sort: 99 },
        });
        workStatusId = created.id;
        workStatusMap.set(wsName, created.id);
      }

      const category = String(row.分类 ?? "").trim();
      const itemPhase = String(row.项目阶段 ?? "").trim();
      const workStatus = String(row.状态 ?? "").trim();
      const hours = Number(row.工时) || 0;
      const content = [category, itemPhase, workStatus].filter(Boolean).join(" ") || "导入数据";

      const leaderName = stripAt(row.项目负责人);
      const leaderId = leaderName ? userIdByName.get(leaderName) : undefined;
      if (leaderId) {
        await prisma.project.update({
          where: { id: project.id },
          data: { leaderId },
        });
      }

      const report = await prisma.dailyReport.upsert({
        where: { userId_reportDate: { userId, reportDate } },
        create: { userId, reportDate },
        update: {},
      });

      await prisma.dailyReportItem.upsert({
        where: { reportId_projectId: { reportId: report.id, projectId: project.id } },
        create: {
          reportId: report.id,
          projectId: project.id,
          workStatusId,
          hours,
          content,
        },
        update: { workStatusId, hours, content },
      });
      imported += 1;
    }
    console.log(`日报条目已 upsert：${imported} 条`);
  }

  console.log("导入完成（未清空现有数据）。");
  console.log(`新用户默认密码：${DEFAULT_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
