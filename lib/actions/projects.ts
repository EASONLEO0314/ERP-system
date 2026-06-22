"use server";

import { revalidatePath } from "next/cache";
import {
  MilestoneStatus,
  PermissionLevel,
  PermissionResource,
  PhaseStatus,
  Prisma,
  ProjectStatus,
  SystemRole,
} from "@prisma/client";
import { z } from "zod";
import { requireSessionUser } from "@/lib/auth";
import { ForbiddenError, getErrorMessage, NotFoundError, ValidationError } from "@/lib/errors";
import {
  assertCanCreateProject,
  assertCanEditProject,
  assertCanManageProjectMembers,
  assertCanViewProject,
  assertCanViewProjectReports,
  assertCustomerVisibleToUser,
  getAccessibleProjectIds,
  visibleProjectsForFill,
} from "@/lib/permissions";
import { hasPermission } from "@/lib/permission-service";
import { writeAuditLog } from "@/lib/audit";
import { createProjectWithPhases, nextProjectCode } from "@/lib/projects/create-project";
import { prisma } from "@/lib/prisma";
import { parseDateString } from "@/lib/dates";
import {
  buildProjectManagementScope,
  loadProjectManagementSource,
} from "@/lib/project-management-source";
import {
  assertProjectRoleAllowedForProject,
  getProjectRolesForProjectId,
} from "@/lib/project-roles";
import type { ActionResult } from "@/lib/actions/users";
// 导入业务规则引擎
import { CategoryBusinessRuleEngine } from "@/lib/business-rules/category-business-rule-engine";

const createProjectSchema = z.object({
  categoryId: z.string().min(1, "请选择项目类别"),
  name: z.string().min(1, "请输入项目名称"),
  description: z.string().optional(),
  leaderId: z.string().min(1, "请选择负责人"),
  customerId: z.string().optional().nullable(),
});

const quickCreateProjectSchema = z.object({
  categoryId: z.string().min(1, "请选择项目类型"),
  name: z.string().min(1, "请输入项目名称").max(200, "项目名称不能超过200个字符"),
  leaderId: z.string().optional().nullable(),
  customerId: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
});

const updateProjectSchema = z.object({
  id: z.string(),
  name: z.string().min(1, "请输入项目名称").max(200, "项目名称不能超过200个字符").optional(),
  leaderId: z.string().min(1, "请选择负责人").optional(),
  description: z.string().optional(),
  code: z.string().optional(),
  status: z.nativeEnum(ProjectStatus),
  budgetHours: z.number().positive().optional().nullable(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  customerId: z.string().optional().nullable(),
  categoryId: z.string().optional(), // 添加类别ID字段
});

const memberSchema = z.object({
  projectId: z.string(),
  userId: z.string(),
  projectRoleId: z.string().min(1, "请选择项目角色"),
});

const updateProjectPhaseSchema = z.object({
  phaseId: z.string(),
  status: z.nativeEnum(PhaseStatus).optional(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
});

const archiveProjectSchema = z.object({
  projectId: z.string().min(1),
  confirmationName: z.string().min(1, "请输入项目名称确认"),
});

export type ProjectListFilter = {
  categoryId?: string;
  status?: ProjectStatus;
  createdFrom?: string;
  createdTo?: string;
  page?: number;
  pageSize?: number;
  leaderId?: string;
  phase?: string;
  subPhase?: string;
  startDateFrom?: string;
  startDateTo?: string;
  endDateFrom?: string;
  endDateTo?: string;
};

export type ProjectListResult = {
  projects: Array<{
    id: string;
    name: string;
    code: string | null;
    description: string | null; // 添加描述字段
    status: ProjectStatus;
    category: { id: string; name: string };
    leader: { id: string; name: string };
    _count: { members: number; phases: number; reportItems: number };
  }>;
  total: number;
  page: number;
  pageSize: number;
};

type ProjectListItem = Prisma.ProjectGetPayload<{
  include: {
    category: { select: { id: true; name: true } };
    leader: { select: { id: true; name: true } };
    _count: { select: { members: true; phases: true; reportItems: true } };
  };
}>;

export async function getProjectCategories() {
  const scope = buildProjectManagementScope(loadProjectManagementSource());
  return prisma.projectCategory.findMany({
    where: scope.categoryNameIn.length > 0 ? { name: { in: scope.categoryNameIn } } : undefined,
    orderBy: { name: "asc" },
    select: { id: true, name: true, templateKey: true },
  });
}

export async function getProjectRoles() {
  return prisma.projectRole.findMany({
    where: { enabled: true },
    orderBy: { sort: "asc" },
    select: { id: true, name: true, code: true },
  });
}

export async function getProjectRolesForProject(projectId: string) {
  const user = await requireSessionUser();
  await assertCanViewProject(user, projectId);
  return getProjectRolesForProjectId(projectId);
}

export async function createProject(
  input: z.infer<typeof createProjectSchema>,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    await assertCanCreateProject(user);

    const parsed = createProjectSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const category = await prisma.projectCategory.findUniqueOrThrow({
      where: { id: parsed.data.categoryId },
    });

    const requiresApproval = await CategoryBusinessRuleEngine.project.requiresApproval(parsed.data.categoryId);
    if (requiresApproval) {
      console.log(`项目类别 ${category.name} 需要审批`);
    }

    const hasBudgetControl = await CategoryBusinessRuleEngine.project.hasBudgetControl(parsed.data.categoryId);
    if (hasBudgetControl) {
      console.log(`项目类别 ${category.name} 启用了预算控制`);
    }

    if (parsed.data.customerId && category.templateKey === "BUSINESS") {
      await assertCustomerVisibleToUser(user, parsed.data.customerId);
    }

    const project = await createProjectWithPhases({
      categoryId: parsed.data.categoryId,
      name: parsed.data.name,
      description: parsed.data.description ?? "",
      leaderId: parsed.data.leaderId,
      customerId:
        category.templateKey === "BUSINESS" ? parsed.data.customerId ?? null : null,
    });

    await writeAuditLog({
      userId: user.id,
      resource: "Project",
      action: "create",
      recordId: project.id,
      after: { id: project.id, name: project.name, customerId: project.customerId },
    });

    revalidatePath("/projects");
    return { success: true, message: "项目创建成功" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function quickCreateProject(
  input: z.infer<typeof quickCreateProjectSchema>,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    await assertCanCreateProject(user);

    const parsed = quickCreateProjectSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const name = parsed.data.name.trim();
    const description = parsed.data.description?.trim() || null;
    const category = await prisma.projectCategory.findUnique({
      where: { id: parsed.data.categoryId },
      select: { id: true, templateKey: true },
    });
    if (!category) {
      throw new ValidationError("项目类型不存在");
    }

    const duplicate = await prisma.project.findFirst({
      where: { name },
      select: { id: true },
    });
    if (duplicate) {
      throw new ValidationError("已存在同名项目");
    }

    if (parsed.data.customerId && category.templateKey === "BUSINESS") {
      await assertCustomerVisibleToUser(user, parsed.data.customerId);
    }

    const code = await nextProjectCode();
    const project = await prisma.project.create({
      data: {
        name,
        description,
        code,
        categoryId: category.id,
        leaderId: parsed.data.leaderId ?? user.id,
        customerId:
          category.templateKey === "BUSINESS" ? parsed.data.customerId ?? null : null,
        status: ProjectStatus.ACTIVE,
      },
      select: { id: true, name: true, code: true, status: true },
    });

    await writeAuditLog({
      userId: user.id,
      resource: "Project",
      action: "quick_create",
      recordId: project.id,
      after: project,
    });

    revalidatePath("/projects");
    return { success: true, message: "项目已创建，可进入详情继续完善信息" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function updateProject(
  input: z.infer<typeof updateProjectSchema>,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    await assertCanEditProject(user, input.id);

    const parsed = updateProjectSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const existing = await prisma.project.findUniqueOrThrow({
      where: { id: parsed.data.id },
      include: { category: { select: { id: true, name: true, templateKey: true } } },
    });

    const data: {
      description: string | null;
      code: string | null;
      status: ProjectStatus;
      budgetHours: number | null;
      startDate: Date | null;
      endDate: Date | null;
      leaderId?: string;
      customerId?: string | null;
      categoryId?: string; // 添加类别ID字段
    } = {
      description: parsed.data.description?.trim() || null,
      code: parsed.data.code?.trim() || null,
      status: parsed.data.status,
      budgetHours: parsed.data.budgetHours ?? null,
      startDate: parsed.data.startDate ? parseDateString(parsed.data.startDate) : null,
      endDate: parsed.data.endDate ? parseDateString(parsed.data.endDate) : null,
    };

    const categoryChanged = parsed.data.categoryId && parsed.data.categoryId !== existing.categoryId;

    if (categoryChanged) {
      const requiresApproval = await CategoryBusinessRuleEngine.project.requiresApproval(parsed.data.categoryId!);
      if (requiresApproval) {
        console.log(`项目类别变更为 ${parsed.data.categoryId}，需要审批`);
      }
    }

    // 如果提供了新的类别ID，则添加到更新数据中
    if (parsed.data.categoryId) {
      data.categoryId = parsed.data.categoryId;
    }

    const canManageAllProjects = await hasPermission(
      user,
      PermissionResource.PROJECT,
      PermissionLevel.MANAGE,
    );
    if (canManageAllProjects && parsed.data.leaderId) {
      data.leaderId = parsed.data.leaderId;
    }

    if (
      existing.category.templateKey === "BUSINESS" &&
      parsed.data.customerId !== undefined
    ) {
      if (parsed.data.customerId) {
        await assertCustomerVisibleToUser(user, parsed.data.customerId);
      }
      data.customerId = parsed.data.customerId;
    }

    const project = await prisma.project.update({
      where: { id: parsed.data.id },
      data,
    });

    await writeAuditLog({
      userId: user.id,
      resource: "Project",
      action: "update",
      recordId: project.id,
      before: { customerId: existing.customerId },
      after: { customerId: project.customerId },
    });

    revalidatePath("/projects");
    revalidatePath(`/projects/${parsed.data.id}`);
    return { success: true, message: "项目更新成功" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function archiveProject(
  input: z.infer<typeof archiveProjectSchema>,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    if (user.systemRole !== SystemRole.SUPER_ADMIN) {
      throw new ForbiddenError("只有超级管理员可以删除项目");
    }

    const parsed = archiveProjectSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const project = await prisma.project.findUnique({
      where: { id: parsed.data.projectId },
      select: { id: true, name: true, status: true },
    });
    if (!project) {
      throw new NotFoundError("项目不存在");
    }

    if (parsed.data.confirmationName.trim() !== project.name) {
      throw new ValidationError("输入的项目名称不匹配");
    }

    if (project.status === ProjectStatus.ARCHIVED) {
      return { success: true, message: "项目已归档" };
    }

    const archived = await prisma.project.update({
      where: { id: project.id },
      data: { status: ProjectStatus.ARCHIVED },
    });

    await writeAuditLog({
      userId: user.id,
      resource: "Project",
      action: "archive",
      recordId: archived.id,
      before: { status: project.status },
      after: { status: archived.status },
    });

    revalidatePath("/projects");
    revalidatePath(`/projects/${project.id}`);
    revalidatePath("/reports/new");
    revalidatePath("/team");
    return { success: true, message: "项目已删除，历史数据已保留" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function updateProjectPhase(
  input: z.infer<typeof updateProjectPhaseSchema>,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();

    const parsed = updateProjectPhaseSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const phase = await prisma.projectPhase.findUnique({
      where: { id: parsed.data.phaseId },
      select: { id: true, projectId: true },
    });

    if (!phase) {
      throw new NotFoundError("阶段不存在");
    }

    await assertCanEditProject(user, phase.projectId);

    await prisma.projectPhase.update({
      where: { id: parsed.data.phaseId },
      data: {
        ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
        ...(parsed.data.startDate !== undefined
          ? {
              startDate: parsed.data.startDate
                ? parseDateString(parsed.data.startDate)
                : null,
            }
          : {}),
        ...(parsed.data.endDate !== undefined
          ? {
              endDate: parsed.data.endDate ? parseDateString(parsed.data.endDate) : null,
            }
          : {}),
      },
    });

    revalidatePath(`/projects/${phase.projectId}`);
    return { success: true, message: "阶段已更新" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function addProjectMember(
  input: z.infer<typeof memberSchema>,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    await assertCanManageProjectMembers(user, input.projectId);

    const parsed = memberSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const existing = await prisma.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId: parsed.data.projectId,
          userId: parsed.data.userId,
        },
      },
    });

    if (existing) {
      throw new ValidationError("该成员已在项目中");
    }

    await assertProjectRoleAllowedForProject(
      parsed.data.projectId,
      parsed.data.projectRoleId,
    );

    await prisma.projectMember.create({
      data: {
        projectId: parsed.data.projectId,
        userId: parsed.data.userId,
        projectRoleId: parsed.data.projectRoleId,
      },
    });

    revalidatePath(`/projects/${parsed.data.projectId}`);
    return { success: true, message: "成员添加成功" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function updateProjectMemberRole(
  input: z.infer<typeof memberSchema>,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    await assertCanManageProjectMembers(user, input.projectId);

    const parsed = memberSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    await assertProjectRoleAllowedForProject(
      parsed.data.projectId,
      parsed.data.projectRoleId,
    );

    await prisma.projectMember.update({
      where: {
        projectId_userId: {
          projectId: parsed.data.projectId,
          userId: parsed.data.userId,
        },
      },
      data: { projectRoleId: parsed.data.projectRoleId },
    });

    revalidatePath(`/projects/${parsed.data.projectId}`);
    return { success: true, message: "成员角色已更新" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function removeProjectMember(
  input: Omit<z.infer<typeof memberSchema>, "projectRoleId">,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    await assertCanManageProjectMembers(user, input.projectId);

    const parsed = memberSchema
      .omit({ projectRoleId: true })
      .safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    await prisma.projectMember.delete({
      where: {
        projectId_userId: {
          projectId: parsed.data.projectId,
          userId: parsed.data.userId,
        },
      },
    });

    revalidatePath(`/projects/${parsed.data.projectId}`);
    return { success: true, message: "成员已移除" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function getProjects(filter?: ProjectListFilter): Promise<ProjectListResult> {
  const user = await requireSessionUser();
  const projectIds = await getAccessibleProjectIds(user);

  if (projectIds.length === 0) {
    return { projects: [], total: 0, page: filter?.page ?? 1, pageSize: filter?.pageSize ?? 20 };
  }

  const where: Prisma.ProjectWhereInput = {
    id: { in: projectIds },
    status: { not: ProjectStatus.ARCHIVED },
  };

  if (filter?.categoryId) {
    where.categoryId = filter.categoryId;
  }
  if (filter?.status) {
    where.status = filter.status;
  }
  if (filter?.leaderId) {
    where.leaderId = filter.leaderId;
  }
  if (filter?.createdFrom || filter?.createdTo) {
    where.createdAt = {};
    if (filter.createdFrom) {
      where.createdAt.gte = parseDateString(filter.createdFrom);
    }
    if (filter.createdTo) {
      where.createdAt.lte = new Date(`${filter.createdTo}T23:59:59.999`);
    }
  }

  if (filter?.startDateFrom || filter?.startDateTo) {
    where.startDate = {};
    if (filter.startDateFrom) {
      where.startDate.gte = parseDateString(filter.startDateFrom);
    }
    if (filter.startDateTo) {
      where.startDate.lte = new Date(`${filter.startDateTo}T23:59:59.999`);
    }
  }

  if (filter?.endDateFrom || filter?.endDateTo) {
    where.endDate = {};
    if (filter.endDateFrom) {
      where.endDate.gte = parseDateString(filter.endDateFrom);
    }
    if (filter.endDateTo) {
      where.endDate.lte = new Date(`${filter.endDateTo}T23:59:59.999`);
    }
  }

  const page = filter?.page ?? 1;
  const pageSize = filter?.pageSize ?? 20;

  let projects: ProjectListItem[] = [];
  let total = 0;

  if (filter?.phase || filter?.subPhase) {
    const phaseWhere: Prisma.ProjectPhaseWhereInput = { projectId: { in: projectIds } };
    if (filter.phase) {
      phaseWhere.phaseName = { contains: filter.phase };
    }
    if (filter.subPhase) {
      phaseWhere.phaseCode = { contains: filter.subPhase };
    }

    const projectPhases = await prisma.projectPhase.findMany({
      where: phaseWhere,
      select: { projectId: true }
    });

    const filteredProjectIds = projectPhases.map(pp => pp.projectId).filter(id => projectIds.includes(id));

    if (filteredProjectIds.length > 0) {
      [projects, total] = await Promise.all([
        prisma.project.findMany({
          where: { ...where, id: { in: filteredProjectIds } },
          include: {
            category: { select: { id: true, name: true } },
            leader: { select: { id: true, name: true } },
            _count: { select: { members: true, phases: true, reportItems: true } },
          },
          orderBy: { createdAt: "desc" },
          take: pageSize,
          skip: (page - 1) * pageSize,
        }),
        prisma.project.count({ where: { ...where, id: { in: filteredProjectIds } } }),
      ]);
    } else {
      projects = [];
      total = 0;
    }
  } else {
    // 没有阶段筛选，直接查询项目
    [projects, total] = await Promise.all([
      prisma.project.findMany({
        where,
        include: {
          category: { select: { id: true, name: true } },
          leader: { select: { id: true, name: true } },
          _count: { select: { members: true, phases: true, reportItems: true } },
        },
        orderBy: { createdAt: "desc" },
        take: pageSize,
        skip: (page - 1) * pageSize,
      }),
      prisma.project.count({ where }),
    ]);
  }

  const mappedProjects = projects.map(project => ({
    id: project.id,
    name: project.name,
    code: project.code,
    description: project.description, // 添加描述字段
    status: project.status,
    category: project.category,
    leader: project.leader,
    _count: project._count
  }));

  return { projects: mappedProjects, total, page, pageSize };
}

export type ProjectDetailData = {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  aiContext: string | null;
  riskNotes: string | null;
  status: ProjectStatus;
  budgetHours: number | null;
  usedHours: number;
  startDate: Date | null;
  endDate: Date | null;
  category: { id: string; name: string; templateKey: string };
  customer: { id: string; name: string } | null;
  leader: { id: string; name: string; department: string | null };
  phases: Array<{
    id: string;
    phaseCode: string;
    phaseName: string;
    startDate: Date | null;
    endDate: Date | null;
    status: PhaseStatus;
    milestones: Array<{
      id: string;
      name: string;
      type: string | null;
      dueDate: Date | null;
      status: MilestoneStatus;
    }>;
  }>;
  members: Array<{
    userId: string;
    projectRole: { id: string; name: string };
    user: {
      id: string;
      name: string;
      department: string | null;
      username: string;
      jobLevel: { code: string; name: string } | null;
    };
  }>;
  memberNotes: Array<{
    id: string;
    content: string;
    createdAt: Date;
    user: { id: string; name: string; department: string | null };
  }>;
};

export async function getProjectDetail(projectId: string): Promise<ProjectDetailData> {
  const user = await requireSessionUser();
  await assertCanViewProject(user, projectId);

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      category: { select: { id: true, name: true, templateKey: true } },
      Customer: { select: { id: true, name: true } },
      leader: {
        select: {
          id: true,
          name: true,
          department: { select: { name: true } },
        },
      },
      phases: {
        orderBy: { phaseCode: "asc" },
        include: {
          Milestone: { orderBy: { dueDate: "asc" } },
        },
      },
      members: {
        include: {
          projectRole: { select: { id: true, name: true } },
          user: {
            select: {
              id: true,
              name: true,
              username: true,
              department: { select: { name: true } },
              jobLevel: { select: { code: true, name: true } },
            },
          },
        },
      },
      memberNotes: {
        orderBy: { createdAt: "desc" },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              department: { select: { name: true } },
            },
          },
        },
      },
    },
  });

  if (!project) {
    throw new NotFoundError("项目不存在");
  }

  const usedHoursResult = await prisma.dailyReportItem.aggregate({
    where: { projectId, workStatus: { countHours: true } },
    _sum: { hours: true },
  });
  const usedHours = usedHoursResult._sum.hours ?? 0;

  return {
    id: project.id,
    name: project.name,
    code: project.code,
    description: project.description,
    aiContext: project.aiContext,
    riskNotes: project.riskNotes,
    status: project.status,
    budgetHours: project.budgetHours,
    usedHours,
    startDate: project.startDate,
    endDate: project.endDate,
    category: project.category,
    customer: project.Customer,
    leader: {
      id: project.leader.id,
      name: project.leader.name,
      department: project.leader.department?.name ?? null,
    },
    phases: project.phases.map((phase) => ({
      id: phase.id,
      phaseCode: phase.phaseCode,
      phaseName: phase.phaseName,
      startDate: phase.startDate,
      endDate: phase.endDate,
      status: phase.status,
      milestones: phase.Milestone,
    })),
    members: project.members.map((member) => ({
      userId: member.userId,
      projectRole: member.projectRole,
      user: {
        id: member.user.id,
        name: member.user.name,
        username: member.user.username,
        department: member.user.department?.name ?? null,
        jobLevel: member.user.jobLevel,
      },
    })),
    memberNotes: project.memberNotes.map((note) => ({
      id: note.id,
      content: note.content,
      createdAt: note.createdAt,
      user: {
        id: note.user.id,
        name: note.user.name,
        department: note.user.department?.name ?? null,
      },
    })),
  };
}

const insightFieldsSchema = z.object({
  projectId: z.string(),
  aiContext: z.string().optional(),
  riskNotes: z.string().optional(),
});

export async function updateProjectInsights(
  input: z.infer<typeof insightFieldsSchema>,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    await assertCanEditProject(user, input.projectId);

    const parsed = insightFieldsSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    await prisma.project.update({
      where: { id: parsed.data.projectId },
      data: {
        aiContext: parsed.data.aiContext?.trim() || null,
        riskNotes: parsed.data.riskNotes?.trim() || null,
      },
    });

    revalidatePath(`/projects/${parsed.data.projectId}`);
    return { success: true, message: "项目背景已更新" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

const memberNoteSchema = z.object({
  projectId: z.string(),
  content: z.string().min(1, "请输入困难说明"),
});

export async function addProjectMemberNote(
  input: z.infer<typeof memberNoteSchema>,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    await assertCanViewProject(user, input.projectId);

    const membership = await prisma.projectMember.findUnique({
      where: {
        projectId_userId: { projectId: input.projectId, userId: user.id },
      },
    });
    if (!membership) {
      throw new ValidationError("仅项目成员可提交困难说明");
    }

    const parsed = memberNoteSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    await prisma.projectMemberNote.create({
      data: {
        projectId: parsed.data.projectId,
        userId: user.id,
        content: parsed.data.content.trim(),
      },
    });

    revalidatePath(`/projects/${parsed.data.projectId}`);
    return { success: true, message: "困难说明已提交" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function getProjectReports(projectId: string) {
  const user = await requireSessionUser();
  await assertCanViewProjectReports(user, projectId);

  const items = await prisma.dailyReportItem.findMany({
    where: { projectId },
    include: {
      workStatus: { select: { name: true } },
      report: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              department: { select: { name: true } },
            },
          },
        },
      },
    },
    orderBy: [{ report: { reportDate: "desc" } }, { id: "desc" }],
  });

  return items.map((item) => ({
    id: item.id,
    date: item.report.reportDate,
    submittedAt: item.report.submittedAt,
    hours: item.hours,
    content: item.content,
    workStatus: item.workStatus.name,
    user: {
      id: item.report.user.id,
      name: item.report.user.name,
      department: item.report.user.department?.name ?? null,
    },
  }));
}

export async function getFillableProjects() {
  const user = await requireSessionUser();
  const baseProjects = await visibleProjectsForFill(user);
  const ids = baseProjects.map((project) => project.id);

  if (ids.length === 0) {
    return [];
  }

  return prisma.project.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      name: true,
      code: true,
      leader: { select: { name: true } },
      category: { select: { id: true, name: true } },
    },
    orderBy: { name: "asc" },
  });
}
