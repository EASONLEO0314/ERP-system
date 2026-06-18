/**
 * ERP P0 种子数据
 *
 * - 字典表（分类/阶段模板/项目角色/职级/工作状态）：SEED_DEMO=1 时写入
 * - 演示用户/项目/日报：SEED_DEMO=1 时全量写入（会清空业务数据）
 *
 * 用法：
 *   SEED_DEMO=1 npm run db:seed
 */
import bcrypt from "bcrypt";
import {
  MilestoneStatus,
  PhaseStatus,
  ProjectStatus,
  SystemRole,
  UserStatus,
  WorkScheduleType,
  LeaveType,
} from "@prisma/client";
import {
  DEFAULT_PERMISSION_TEMPLATES,
  encodePermissionActions,
} from "@/lib/permission-template-config";
import { prisma } from "@/lib/prisma";
import { eachDayInRange, formatISODate, getWeekStartForDate, getWeekRange } from "@/lib/dates";
import { WORKDAYS } from "@/lib/config";

const PASSWORDS = {
  admin: "Admin123!",
  leader: "Leader123!",
  member: "Member123!",
  sales: "Sales123!",
} as const;

async function hash(password: string) {
  return bcrypt.hash(password, 12);
}

async function seedPermissionTemplates() {
  for (const templateSeed of DEFAULT_PERMISSION_TEMPLATES) {
    const template = await prisma.permissionTemplate.upsert({
      where: { key: templateSeed.key },
      update: {
        name: templateSeed.name,
        description: templateSeed.description,
        isSystem: true,
        sort: templateSeed.sort,
      },
      create: {
        key: templateSeed.key,
        name: templateSeed.name,
        description: templateSeed.description,
        isSystem: true,
        sort: templateSeed.sort,
        id: `pt-${templateSeed.key.replace('system-', '')}`,
        updatedAt: new Date(),
      },
    });

    for (const rule of templateSeed.rules) {
      await prisma.permissionRule.upsert({
        where: {
          templateId_resource: {
            templateId: template.id,
            resource: rule.resource,
          },
        },
        update: {
          level: rule.level,
          scope: rule.scope,
          actions: encodePermissionActions(rule.actions),
        },
        create: {
          id: `ptr-${template.id.replace('pt-', '').replace('system-', '')}-${rule.resource.toLowerCase()}`,
          templateId: template.id,
          resource: rule.resource,
          level: rule.level,
          scope: rule.scope,
          actions: encodePermissionActions(rule.actions),
          updatedAt: new Date(),
        },
      });
    }

    const users = await prisma.user.findMany({
      where: { systemRole: templateSeed.systemRole },
      select: { id: true },
    });

    for (const user of users) {
      await prisma.permissionTemplateMember.upsert({
        where: {
          templateId_userId: {
            templateId: template.id,
            userId: user.id,
          },
        },
        update: {},
        create: {
          templateId: template.id,
          userId: user.id,
        },
      });
    }
  }
}

const PROJECT_CATEGORIES = [
  { name: "业务", templateKey: "BUSINESS" },
  { name: "研发", templateKey: "RND" },
  { name: "产品", templateKey: "RND" },
  { name: "工程", templateKey: "RND" },
] as const;

const BUSINESS_PHASES = [
  { phaseCode: "S0", phaseName: "目标客户", sort: 0 },
  { phaseCode: "S1", phaseName: "已触达", sort: 1 },
  { phaseCode: "S2", phaseName: "明确需求", sort: 2 },
  { phaseCode: "S3", phaseName: "方案匹配", sort: 3 },
  { phaseCode: "S4", phaseName: "预算报价·谈判", sort: 4 },
  { phaseCode: "S5", phaseName: "立项", sort: 5 },
  { phaseCode: "S6", phaseName: "采购", sort: 6 },
  { phaseCode: "S7", phaseName: "签约", sort: 7 },
  { phaseCode: "S8", phaseName: "交付", sort: 8 },
  { phaseCode: "S9", phaseName: "验收", sort: 9 },
  { phaseCode: "S10", phaseName: "回款", sort: 10 },
  { phaseCode: "S11", phaseName: "售后·续约", sort: 11 },
] as const;

const RND_PHASES = [
  { phaseCode: "R1", phaseName: "探索", sort: 0 },
  { phaseCode: "R2", phaseName: "开发", sort: 1 },
  { phaseCode: "R3", phaseName: "测试", sort: 2 },
  { phaseCode: "R4", phaseName: "案例", sort: 3 },
  { phaseCode: "R5", phaseName: "benchmark", sort: 4 },
  { phaseCode: "R6", phaseName: "结项", sort: 5 },
  { phaseCode: "R7", phaseName: "维护", sort: 6 },
] as const;

const PROJECT_ROLES = [
  "解决方案负责人",
  "销售",
  "产品经理",
  "技术经理",
  "FDE",
  "本体论工程师",
  "数据工程师",
  "产品工程师",
  "测试工程师",
  "AI架构师",
  "AI4S",
] as const;

const JOB_LEVELS = [
  { code: "P1", name: "P1", sort: 1 },
  { code: "P2", name: "P2", sort: 2 },
  { code: "P3", name: "P3", sort: 3 },
  { code: "P4", name: "P4", sort: 4 },
  { code: "P5", name: "P5", sort: 5 },
  { code: "P6", name: "P6", sort: 6 },
  { code: "M1", name: "M1", sort: 7 },
  { code: "M2", name: "M2", sort: 8 },
  { code: "M3", name: "M3", sort: 9 },
  { code: "M4", name: "M4", sort: 10 },
  { code: "M5", name: "M5", sort: 11 },
  { code: "M6", name: "M6", sort: 12 },
] as const;

const WORK_STATUSES = [
  { name: "线下办公", countHours: true, sort: 0 },
  { name: "居家办公", countHours: true, sort: 1 },
  { name: "出差", countHours: true, sort: 2 },
  { name: "请假", countHours: false, sort: 3 },
  { name: "驻场", countHours: true, sort: 4 },
  { name: "实验室坐班", countHours: true, sort: 5 },
] as const;

async function seedDictionaries() {
  for (const cat of PROJECT_CATEGORIES) {
    await prisma.projectCategory.upsert({
      where: { name: cat.name },
      create: cat,
      update: { templateKey: cat.templateKey },
    });
  }

  for (const phase of BUSINESS_PHASES) {
    await prisma.phaseTemplate.upsert({
      where: {
        templateKey_phaseCode: { templateKey: "BUSINESS", phaseCode: phase.phaseCode },
      },
      create: { templateKey: "BUSINESS", ...phase },
      update: { phaseName: phase.phaseName, sort: phase.sort },
    });
  }

  for (const phase of RND_PHASES) {
    await prisma.phaseTemplate.upsert({
      where: {
        templateKey_phaseCode: { templateKey: "RND", phaseCode: phase.phaseCode },
      },
      create: { templateKey: "RND", ...phase },
      update: { phaseName: phase.phaseName, sort: phase.sort },
    });
  }

  for (let i = 0; i < PROJECT_ROLES.length; i++) {
    const name = PROJECT_ROLES[i];
    await prisma.projectRole.upsert({
      where: { name },
      create: { name, sort: i },
      update: { sort: i },
    });
  }

  for (const level of JOB_LEVELS) {
    await prisma.jobLevel.upsert({
      where: { code: level.code },
      create: level,
      update: { name: level.name, sort: level.sort },
    });
  }

  for (const ws of WORK_STATUSES) {
    await prisma.workStatus.upsert({
      where: { name: ws.name },
      create: ws,
      update: { countHours: ws.countHours, sort: ws.sort },
    });
  }
}

async function nextProjectCode(year: number) {
  const prefix = `P-${year}-`;
  const existing = await prisma.project.findMany({
    where: { code: { startsWith: prefix } },
    select: { code: true },
  });
  const maxSeq = existing.reduce((max, p) => {
    const seq = Number.parseInt(p.code?.slice(prefix.length) ?? "0", 10);
    return Number.isFinite(seq) ? Math.max(max, seq) : max;
  }, 0);
  return `${prefix}${String(maxSeq + 1).padStart(3, "0")}`;
}

async function createProjectWithPhases(params: {
  name: string;
  description: string;
  leaderId: string;
  categoryName: string;
  code?: string;
  budgetHours?: number;
  extraMembers?: Array<{ userId: string; projectRoleName: string }>;
}) {
  const category = await prisma.projectCategory.findUniqueOrThrow({
    where: { name: params.categoryName },
  });
  const templates = await prisma.phaseTemplate.findMany({
    where: { templateKey: category.templateKey },
    orderBy: { sort: "asc" },
  });
  const leaderRole = await prisma.projectRole.findUniqueOrThrow({
    where: { name: "解决方案负责人" },
  });

  const year = new Date().getFullYear();
  const startDate = new Date(year, 0, 1);
  const endDate = new Date(year, 11, 31);
  const code = params.code ?? (await nextProjectCode(year));

  const memberCreates: Array<{ userId: string; projectRoleId: string }> = [
    { userId: params.leaderId, projectRoleId: leaderRole.id },
  ];

  for (const m of params.extraMembers ?? []) {
    const role = await prisma.projectRole.findUniqueOrThrow({
      where: { name: m.projectRoleName },
    });
    if (!memberCreates.some((entry) => entry.userId === m.userId)) {
      memberCreates.push({ userId: m.userId, projectRoleId: role.id });
    }
  }

  return prisma.project.create({
    data: {
      name: params.name,
      description: params.description,
      leaderId: params.leaderId,
      categoryId: category.id,
      code,
      status: ProjectStatus.ACTIVE,
      budgetHours: params.budgetHours ?? null,
      startDate,
      endDate,
      phases: {
        create: templates.map((t) => ({
          phaseCode: t.phaseCode,
          phaseName: t.phaseName,
          startDate,
          endDate,
          status: PhaseStatus.NOT_STARTED,
        })),
      },
      members: { create: memberCreates },
    },
    include: { phases: true, members: true },
  });
}

async function seedDemoData() {
  await prisma.aiChatMessage.deleteMany();
  await prisma.aiChatSession.deleteMany();
  await prisma.aiUsageLog.deleteMany();
  await prisma.aiInsight.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.projectMemberNote.deleteMany();
  await prisma.milestone.deleteMany();
  await prisma.dailyReportItem.deleteMany();
  await prisma.dailyReport.deleteMany();
  await prisma.projectMember.deleteMany();
  await prisma.projectPhase.deleteMany();
  await prisma.project.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.user.deleteMany();
  await prisma.department.deleteMany();

  const p3 = await prisma.jobLevel.findUniqueOrThrow({ where: { code: "P3" } });
  const p4 = await prisma.jobLevel.findUniqueOrThrow({ where: { code: "P4" } });
  const m2 = await prisma.jobLevel.findUniqueOrThrow({ where: { code: "M2" } });

  const deptMgmt = await prisma.department.create({
    data: { name: "管理层" },
  });
  const deptRd = await prisma.department.create({
    data: { name: "研发部", parentId: deptMgmt.id },
  });
  const deptProduct = await prisma.department.create({
    data: { name: "产品部", parentId: deptMgmt.id },
  });

  const admin = await prisma.user.create({
    data: {
      username: "admin",
      passwordHash: await hash(PASSWORDS.admin),
      name: "系统管理员",
      departmentId: deptMgmt.id,
      systemRole: SystemRole.SUPER_ADMIN,
      jobLevelId: m2.id,
      status: UserStatus.ACTIVE,
      workScheduleType: WorkScheduleType.FIXED,
      standardDailyHours: 8,
    },
  });

  await prisma.department.update({
    where: { id: deptMgmt.id },
    data: { leaderId: admin.id },
  });

  const leader1 = await prisma.user.create({
    data: {
      username: "leader1",
      passwordHash: await hash(PASSWORDS.leader),
      name: "张负责人",
      departmentId: deptRd.id,
      systemRole: SystemRole.LEADER,
      jobLevelId: m2.id,
      workScheduleType: WorkScheduleType.FIXED,
      standardDailyHours: 8,
    },
  });

  const leader2 = await prisma.user.create({
    data: {
      username: "leader2",
      passwordHash: await hash(PASSWORDS.leader),
      name: "李负责人",
      departmentId: deptProduct.id,
      systemRole: SystemRole.LEADER,
      jobLevelId: m2.id,
      workScheduleType: WorkScheduleType.FIXED,
      standardDailyHours: 8,
    },
  });

  await prisma.department.update({
    where: { id: deptRd.id },
    data: { leaderId: leader1.id },
  });
  await prisma.department.update({
    where: { id: deptProduct.id },
    data: { leaderId: leader2.id },
  });

  const member1 = await prisma.user.create({
    data: {
      username: "member1",
      passwordHash: await hash(PASSWORDS.member),
      name: "王执行",
      departmentId: deptRd.id,
      systemRole: SystemRole.MEMBER,
      jobLevelId: p3.id,
      workScheduleType: WorkScheduleType.FIXED,
      standardDailyHours: 8,
    },
  });

  const member2 = await prisma.user.create({
    data: {
      username: "member2",
      passwordHash: await hash(PASSWORDS.member),
      name: "赵执行",
      departmentId: deptRd.id,
      systemRole: SystemRole.MEMBER,
      jobLevelId: p4.id,
      workScheduleType: WorkScheduleType.FIXED,
      standardDailyHours: 8,
    },
  });

  const member3 = await prisma.user.create({
    data: {
      username: "member3",
      passwordHash: await hash(PASSWORDS.member),
      name: "刘执行",
      departmentId: deptProduct.id,
      systemRole: SystemRole.MEMBER,
      jobLevelId: p3.id,
      workScheduleType: WorkScheduleType.FIXED,
      standardDailyHours: 8,
    },
  });

  const sales1 = await prisma.user.create({
    data: {
      username: "sales1",
      passwordHash: await hash(PASSWORDS.sales),
      name: "陈销售",
      departmentId: deptProduct.id,
      systemRole: SystemRole.SALES,
      jobLevelId: p4.id,
      workScheduleType: WorkScheduleType.FIXED,
      standardDailyHours: 8,
    },
  });

  const customerCentral = await prisma.customer.create({
    data: {
      name: "某央企集团",
      industry: "能源",
      contactName: "王总",
      contactInfo: "13800000001",
      ownerId: sales1.id,
    },
  });
  await prisma.customer.createMany({
    data: [
      {
        name: "华东制造有限公司",
        industry: "制造业",
        contactName: "李经理",
        ownerId: sales1.id,
      },
      {
        name: "智慧园区运营中心",
        industry: "园区运营",
        contactName: "赵主任",
        ownerId: sales1.id,
      },
    ],
  });

  const businessProject = await createProjectWithPhases({
    name: "某央企数字化交付",
    description: "业务类项目示例：从触达到售后全阶段",
    leaderId: leader2.id,
    categoryName: "业务",
    code: `P-${new Date().getFullYear()}-001`,
    budgetHours: 500,
    extraMembers: [
      { userId: sales1.id, projectRoleName: "销售" },
      { userId: member1.id, projectRoleName: "FDE" },
      { userId: member3.id, projectRoleName: "产品经理" },
    ],
  });

  await prisma.project.update({
    where: { id: businessProject.id },
    data: { customerId: customerCentral.id },
  });

  const rndProject = await createProjectWithPhases({
    name: "星使智算平台",
    description: "研发类项目示例：探索到维护全阶段",
    leaderId: leader1.id,
    categoryName: "研发",
    code: `P-${new Date().getFullYear()}-002`,
    budgetHours: 800,
    extraMembers: [
      { userId: member1.id, projectRoleName: "FDE" },
      { userId: member2.id, projectRoleName: "测试工程师" },
    ],
  });

  // 标记业务项目当前推进到 S3
  await prisma.projectPhase.updateMany({
    where: {
      projectId: businessProject.id,
      phaseCode: { in: ["S0", "S1", "S2"] },
    },
    data: { status: PhaseStatus.DONE },
  });
  const businessS3Phase = businessProject.phases.find((p) => p.phaseCode === "S3")!;
  await prisma.projectPhase.update({
    where: { id: businessS3Phase.id },
    data: { status: PhaseStatus.IN_PROGRESS },
  });

  await prisma.milestone.createMany({
    data: [
      {
        phaseId: businessS3Phase.id,
        name: "方案 PPT",
        type: "交付物",
        dueDate: new Date("2026-07-15"),
        status: MilestoneStatus.PENDING,
      },
      {
        phaseId: businessS3Phase.id,
        name: "客户沟通会",
        type: "会议",
        dueDate: new Date("2026-06-20"),
        status: MilestoneStatus.DONE,
      },
    ],
  });

  // 标记研发项目当前推进到 R2
  await prisma.projectPhase.updateMany({
    where: {
      projectId: rndProject.id,
      phaseCode: "R1",
    },
    data: { status: PhaseStatus.DONE },
  });
  await prisma.projectPhase.update({
    where: { id: rndProject.phases.find((p) => p.phaseCode === "R2")!.id },
    data: { status: PhaseStatus.IN_PROGRESS },
  });

  const wsOffice = await prisma.workStatus.findUniqueOrThrow({ where: { name: "线下办公" } });
  const wsRemote = await prisma.workStatus.findUniqueOrThrow({ where: { name: "居家办公" } });
  const wsLeave = await prisma.workStatus.findUniqueOrThrow({ where: { name: "请假" } });
  const wsTravel = await prisma.workStatus.findUniqueOrThrow({ where: { name: "出差" } });

  const d = (iso: string) => new Date(iso);
  const submitted = (iso: string) => new Date(iso);

  // member1：一天多项目
  await prisma.dailyReport.create({
    data: {
      userId: member1.id,
      reportDate: d("2026-06-01"),
      submittedAt: submitted("2026-06-01T18:00:00"),
      items: {
        create: [
          {
            projectId: rndProject.id,
            workStatusId: wsOffice.id,
            hours: 4,
            content: "日报模块 ERP 改造开发",
          },
          {
            projectId: businessProject.id,
            workStatusId: wsTravel.id,
            hours: 3,
            content: "客户现场需求调研",
          },
        ],
      },
    },
  });

  // member2：含请假明细
  await prisma.dailyReport.create({
    data: {
      userId: member2.id,
      reportDate: d("2026-05-30"),
      submittedAt: submitted("2026-05-30T09:00:00"),
      items: {
        create: [
          {
            projectId: rndProject.id,
            workStatusId: wsLeave.id,
            hours: 0,
            content: "病假",
          },
        ],
      },
    },
  });

  // member2：正常工作
  await prisma.dailyReport.create({
    data: {
      userId: member2.id,
      reportDate: d("2026-05-29"),
      submittedAt: submitted("2026-05-29T18:00:00"),
      items: {
        create: [
          {
            projectId: rndProject.id,
            workStatusId: wsOffice.id,
            hours: 6,
            content: "Prisma schema 迁移与 seed 编写",
          },
        ],
      },
    },
  });

  // leader1 代填 member1
  await prisma.dailyReport.create({
    data: {
      userId: member1.id,
      filledById: leader1.id,
      reportDate: d("2026-06-02"),
      submittedAt: submitted("2026-06-02T17:00:00"),
      items: {
        create: [
          {
            projectId: rndProject.id,
            workStatusId: wsRemote.id,
            hours: 5,
            content: "远程联调权限模块",
          },
        ],
      },
    },
  });

  // 添加初始薪资规则配置
  const defaultSalaryRule = await prisma.salaryRuleConfig.create({
    data: {
      hourlyRatePercentage: 100.0,
      annualLeavePayPercentage: 100.0,
      compTimePayPercentage: 100.0,
      personalLeavePayPercentage: 0.0,
      sickLeavePayPercentages: [
        { from: 1, to: 5, percentage: 80 },
        { from: 6, to: 20, percentage: 60 },
        { from: 21, percentage: 40 }
      ],
      standardDailyHours: 8.0,
      effectiveFrom: new Date("2024-01-01"),
      effectiveTo: null,
    }
  });

  console.log("ERP P1 demo seed completed.");
  console.log("Accounts:");
  console.log(`  admin / ${PASSWORDS.admin}`);
  console.log(`  leader1, leader2 / ${PASSWORDS.leader}`);
  console.log(`  member1~member3 / ${PASSWORDS.member}`);
  console.log(`  sales1 / ${PASSWORDS.sales}`);
  console.log(`Projects: ${businessProject.name} (${businessProject.phases.length} phases)`);
  console.log(`          ${rndProject.name} (${rndProject.phases.length} phases)`);
  console.log(`Dictionaries: ${PROJECT_CATEGORIES.length} categories, ${WORK_STATUSES.length} work statuses`);
}

async function main() {
  await seedPermissionTemplates();

  if (process.env.SEED_DEMO !== "1") {
    console.log(
      "已跳过 seed（不会修改数据库）。\n" +
        "  - ERP 演示数据：SEED_DEMO=1 npm run db:seed\n" +
        "  - 从 Excel 导入（旧流程，待 ERP 数据迁移脚本）：npm run db:import",
    );
    return;
  }

  console.warn("SEED_DEMO=1：写入 ERP P0 字典 + 演示数据，请勿在生产库使用。");

  await seedDictionaries();
  await seedDemoData();
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });