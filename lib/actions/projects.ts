"use server";

import { revalidatePath } from "next/cache";
import {
  MilestoneStatus,
  PermissionLevel,
  PermissionResource,
  PhaseStatus,
  Prisma,
  ProjectStageSubmissionStatus,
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
import { ensureBusinessProjectStages } from "@/lib/business-project-stages";
import { buildProjectStageAttachmentDownloadUrl } from "@/lib/project-stage-attachments";
import type { ActionResult } from "@/lib/actions/users";
// 导入业务规则引擎
import { CategoryBusinessRuleEngine } from "@/lib/business-rules/category-business-rule-engine";

const createProjectSchema = z.object({
  categoryId: z.string().min(1, "请选择项目类别"),
  name: z.string().min(1, "请输入项目名称"),
  description: z.string().optional(),
  leaderId: z.string().min(1, "请选择负责人"),
  customerId: z.string().optional().nullable(),
  externalProjectName: z.string().optional().nullable(),
  customerNameSnapshot: z.string().optional().nullable(),
  customerType: z.string().optional().nullable(),
  requirementClarity: z.string().optional().nullable(),
  budgetStatus: z.string().optional().nullable(),
  salesStage: z.string().optional().nullable(),
  horizontalStatus: z.string().optional().nullable(),
});

const quickCreateProjectSchema = z.object({
  categoryId: z.string().min(1, "请选择项目类型"),
  name: z.string().min(1, "请输入项目名称").max(200, "项目名称不能超过200个字符"),
  leaderId: z.string().optional().nullable(),
  customerId: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  externalProjectName: z.string().optional().nullable(),
  customerNameSnapshot: z.string().optional().nullable(),
  customerType: z.string().optional().nullable(),
  requirementClarity: z.string().optional().nullable(),
  budgetStatus: z.string().optional().nullable(),
  salesStage: z.string().optional().nullable(),
  horizontalStatus: z.string().optional().nullable(),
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
  externalProjectName: z.string().optional().nullable(),
  customerNameSnapshot: z.string().optional().nullable(),
  customerType: z.string().optional().nullable(),
  requirementClarity: z.string().optional().nullable(),
  budgetStatus: z.string().optional().nullable(),
  salesStage: z.string().optional().nullable(),
  horizontalStatus: z.string().optional().nullable(),
});

const memberSchema = z.object({
  projectId: z.string(),
  userId: z.string(),
  projectRoleId: z.string().min(1, "请选择项目角色"),
});

const updateProjectPhaseSchema = z.object({
  phaseId: z.string(),
  phaseName: z.string().optional(),
  stageGoal: z.string().optional().nullable(),
  nextStageGoal: z.string().optional().nullable(),
  deliverables: z.string().optional().nullable(),
  arResponsibilities: z.string().optional().nullable(),
  collaborativeRoles: z.string().optional().nullable(),
  companyExperienceNotes: z.string().optional().nullable(),
  status: z.nativeEnum(PhaseStatus).optional(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
});

const projectStageAttachmentSchema = z.object({
  fileName: z.string().min(1, "附件名称不能为空").max(200, "附件名称不能超过200个字符"),
  fileUrl: z.string().min(1, "附件链接不能为空").max(1000, "附件链接不能超过1000个字符"),
  fileSize: z.number().int().positive().optional().nullable(),
  mimeType: z.string().max(100, "附件类型不能超过100个字符").optional().nullable(),
});

const submitProjectStageSchema = z.object({
  phaseId: z.string().min(1, "请选择项目阶段"),
  description: z.string().max(2000, "提交说明不能超过2000个字符").optional().nullable(),
  attachments: z.array(projectStageAttachmentSchema).max(10, "最多提交10个附件").optional(),
});

const reviewProjectStageSubmissionSchema = z.object({
  submissionId: z.string().min(1, "请选择审批记录"),
  decision: z.enum(["APPROVED", "REJECTED"]),
  rejectReason: z.string().max(1000, "打回原因不能超过1000个字符").optional().nullable(),
});

const archiveProjectSchema = z.object({
  projectId: z.string().min(1),
  confirmationName: z.string().min(1, "请输入项目名称确认"),
});

function optionalText(value: string | null | undefined) {
  return value?.trim() || null;
}

function projectBusinessInfoData(input: {
  externalProjectName?: string | null;
  customerNameSnapshot?: string | null;
  customerType?: string | null;
  requirementClarity?: string | null;
  budgetStatus?: string | null;
  salesStage?: string | null;
  horizontalStatus?: string | null;
}) {
  return {
    externalProjectName: optionalText(input.externalProjectName),
    customerNameSnapshot: optionalText(input.customerNameSnapshot),
    customerType: optionalText(input.customerType),
    requirementClarity: optionalText(input.requirementClarity),
    budgetStatus: optionalText(input.budgetStatus),
    salesStage: optionalText(input.salesStage),
    horizontalStatus: optionalText(input.horizontalStatus),
  };
}

function phaseSortValue(phaseCode: string) {
  const match = /^S(\d+)$/.exec(phaseCode);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}

function getCurrentBusinessStage(
  phases: Array<{ phaseCode: string; phaseName: string; status: PhaseStatus }>,
) {
  const sorted = [...phases].sort((a, b) => phaseSortValue(a.phaseCode) - phaseSortValue(b.phaseCode));
  return (
    sorted.find((phase) => phase.status === PhaseStatus.IN_PROGRESS) ??
    [...sorted].reverse().find((phase) => phase.status === PhaseStatus.DONE) ??
    sorted.find((phase) => phase.phaseCode === "S1") ??
    sorted[0] ??
    null
  );
}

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
  customerType?: string;
  requirementClarity?: string;
  budgetStatus?: string;
  salesStage?: string;
  horizontalStatus?: string;
};

export type ProjectListResult = {
  projects: Array<{
    id: string;
    name: string;
    code: string | null;
    description: string | null; // 添加描述字段
    externalProjectName: string | null;
    customerNameSnapshot: string | null;
    customerType: string | null;
    requirementClarity: string | null;
    budgetStatus: string | null;
    salesStage: string | null;
    horizontalStatus: string | null;
    status: ProjectStatus;
    category: { id: string; name: string };
    leader: { id: string; name: string };
    customer: { id: string; name: string } | null;
    _count: { members: number; phases: number; reportItems: number };
    currentStage: {
      phaseCode: string;
      phaseName: string;
      status: PhaseStatus;
    } | null;
  }>;
  total: number;
  page: number;
  pageSize: number;
};

type ProjectListItem = Prisma.ProjectGetPayload<{
  include: {
    category: { select: { id: true; name: true } };
    leader: { select: { id: true; name: true } };
    Customer: { select: { id: true; name: true } };
    phases: {
      select: { phaseCode: true; phaseName: true; status: true };
    };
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

    await prisma.project.update({
      where: { id: project.id },
      data: projectBusinessInfoData(parsed.data),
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
        ...projectBusinessInfoData(parsed.data),
      },
      select: { id: true, name: true, code: true, status: true },
    });
    await ensureBusinessProjectStages(project.id);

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
      externalProjectName?: string | null;
      customerNameSnapshot?: string | null;
      customerType?: string | null;
      requirementClarity?: string | null;
      budgetStatus?: string | null;
      salesStage?: string | null;
      horizontalStatus?: string | null;
    } = {
      description: parsed.data.description?.trim() || null,
      code: parsed.data.code?.trim() || null,
      status: parsed.data.status,
      budgetHours: parsed.data.budgetHours ?? null,
      startDate: parsed.data.startDate ? parseDateString(parsed.data.startDate) : null,
      endDate: parsed.data.endDate ? parseDateString(parsed.data.endDate) : null,
      ...projectBusinessInfoData(parsed.data),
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
        ...(parsed.data.phaseName !== undefined
          ? { phaseName: parsed.data.phaseName.trim() }
          : {}),
        ...(parsed.data.stageGoal !== undefined
          ? { stageGoal: optionalText(parsed.data.stageGoal) }
          : {}),
        ...(parsed.data.nextStageGoal !== undefined
          ? { nextStageGoal: optionalText(parsed.data.nextStageGoal) }
          : {}),
        ...(parsed.data.deliverables !== undefined
          ? { deliverables: optionalText(parsed.data.deliverables) }
          : {}),
        ...(parsed.data.arResponsibilities !== undefined
          ? { arResponsibilities: optionalText(parsed.data.arResponsibilities) }
          : {}),
        ...(parsed.data.collaborativeRoles !== undefined
          ? { collaborativeRoles: optionalText(parsed.data.collaborativeRoles) }
          : {}),
        ...(parsed.data.companyExperienceNotes !== undefined
          ? { companyExperienceNotes: optionalText(parsed.data.companyExperienceNotes) ?? "" }
          : {}),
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

export async function submitProjectStageForApproval(
  input: z.infer<typeof submitProjectStageSchema>,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    const parsed = submitProjectStageSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const phase = await prisma.projectPhase.findUnique({
      where: { id: parsed.data.phaseId },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            leaderId: true,
            category: { select: { templateKey: true } },
            members: { select: { userId: true } },
          },
        },
      },
    });

    if (!phase) {
      throw new NotFoundError("阶段不存在");
    }
    if (phase.project.category.templateKey !== "BUSINESS") {
      throw new ValidationError("只有业务类型项目可以提交阶段审批");
    }
    if (phase.status !== PhaseStatus.IN_PROGRESS && phase.status !== PhaseStatus.REJECTED) {
      throw new ValidationError("只有进行中或已打回的阶段可以提交审批");
    }

    let canEdit = false;
    try {
      await assertCanEditProject(user, phase.projectId);
      canEdit = true;
    } catch {
      canEdit = false;
    }
    const isProjectMember =
      phase.project.leaderId === user.id ||
      phase.project.members.some((member) => member.userId === user.id);
    if (!canEdit && !isProjectMember) {
      throw new ForbiddenError("无权提交该项目阶段");
    }

    const pending = await prisma.projectStageSubmission.findFirst({
      where: {
        projectPhaseId: phase.id,
        status: ProjectStageSubmissionStatus.PENDING,
      },
      select: { id: true },
    });
    if (pending) {
      throw new ValidationError("已有待审批记录，不能重复提交");
    }

    const submission = await prisma.$transaction(async (tx) => {
      const created = await tx.projectStageSubmission.create({
        data: {
          projectId: phase.projectId,
          projectPhaseId: phase.id,
          submitterId: user.id,
          description: optionalText(parsed.data.description),
          attachments: parsed.data.attachments?.length
            ? {
                create: parsed.data.attachments.map((attachment) => ({
                  fileName: attachment.fileName.trim(),
                  fileUrl: attachment.fileUrl.trim(),
                  fileSize: attachment.fileSize ?? null,
                  mimeType: optionalText(attachment.mimeType),
                })),
              }
            : undefined,
        },
        select: { id: true },
      });

      if (phase.status === PhaseStatus.REJECTED) {
        await tx.projectPhase.update({
          where: { id: phase.id },
          data: { status: PhaseStatus.IN_PROGRESS },
        });
      }

      return created;
    });

    await writeAuditLog({
      userId: user.id,
      resource: "ProjectStageSubmission",
      action: "SUBMIT",
      recordId: submission.id,
      after: { projectId: phase.projectId, phaseCode: phase.phaseCode },
    });

    revalidatePath(`/projects/${phase.projectId}`);
    revalidatePath("/approvals");
    return { success: true, message: "阶段已提交审批" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function reviewProjectStageSubmission(
  input: z.infer<typeof reviewProjectStageSubmissionSchema>,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    const parsed = reviewProjectStageSubmissionSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }
    if (parsed.data.decision === "REJECTED" && !optionalText(parsed.data.rejectReason)) {
      throw new ValidationError("打回时必须填写原因");
    }

    const submission = await prisma.projectStageSubmission.findUnique({
      where: { id: parsed.data.submissionId },
      include: {
        project: { select: { id: true, leaderId: true } },
        projectPhase: { select: { id: true, projectId: true, phaseCode: true } },
      },
    });

    if (!submission) {
      throw new NotFoundError("审批记录不存在");
    }
    if (submission.status !== ProjectStageSubmissionStatus.PENDING) {
      throw new ValidationError("该审批记录已处理");
    }

    await assertCanEditProject(user, submission.projectId);

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.projectStageSubmission.update({
        where: { id: submission.id },
        data: {
          status:
            parsed.data.decision === "APPROVED"
              ? ProjectStageSubmissionStatus.APPROVED
              : ProjectStageSubmissionStatus.REJECTED,
          approverId: user.id,
          reviewedAt: now,
          rejectReason:
            parsed.data.decision === "REJECTED"
              ? optionalText(parsed.data.rejectReason)
              : null,
        },
      });

      if (parsed.data.decision === "REJECTED") {
        await tx.projectPhase.update({
          where: { id: submission.projectPhaseId },
          data: { status: PhaseStatus.REJECTED },
        });
        return;
      }

      await tx.projectPhase.update({
        where: { id: submission.projectPhaseId },
        data: { status: PhaseStatus.APPROVED },
      });

      const nextPhaseCode = nextBusinessPhaseCode(submission.projectPhase.phaseCode);
      if (nextPhaseCode) {
        await tx.projectPhase.updateMany({
          where: {
            projectId: submission.projectId,
            phaseCode: nextPhaseCode,
            status: { in: [PhaseStatus.NOT_STARTED, PhaseStatus.REJECTED] },
          },
          data: { status: PhaseStatus.IN_PROGRESS },
        });
      }
    });

    await writeAuditLog({
      userId: user.id,
      resource: "ProjectStageSubmission",
      action: parsed.data.decision,
      recordId: submission.id,
      after: {
        projectId: submission.projectId,
        phaseCode: submission.projectPhase.phaseCode,
        rejectReason: parsed.data.rejectReason ?? null,
      },
    });

    revalidatePath(`/projects/${submission.projectId}`);
    revalidatePath("/approvals");
    return {
      success: true,
      message: parsed.data.decision === "APPROVED" ? "阶段审批已通过" : "阶段审批已打回",
    };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function getProjectStageSubmissionsForApprovalCenter(input?: {
  status?: string | null;
  page?: number;
  pageSize?: number;
}) {
  const user = await requireSessionUser();
  const page = input?.page && input.page > 0 ? input.page : 1;
  const pageSize = input?.pageSize && input.pageSize > 0 ? input.pageSize : 20;
  const statusValues = Object.values(ProjectStageSubmissionStatus);
  const status = statusValues.includes(input?.status as ProjectStageSubmissionStatus)
    ? (input?.status as ProjectStageSubmissionStatus)
    : undefined;
  if (input?.status && !status) {
    return {
      data: [],
      total: 0,
      stats: { total: 0, pending: 0, approved: 0, rejected: 0 },
    };
  }

  const canManageProjects = await hasPermission(
    user,
    PermissionResource.PROJECT,
    PermissionLevel.MANAGE,
  );

  const where: Prisma.ProjectStageSubmissionWhereInput = {
    ...(status ? { status } : {}),
    ...(canManageProjects
      ? {}
      : {
          project: {
            OR: [{ leaderId: user.id }, { members: { some: { userId: user.id } } }],
          },
        }),
  };

  const [submissions, total, pending, approved, rejected] = await Promise.all([
    prisma.projectStageSubmission.findMany({
      where,
      orderBy: { submittedAt: "desc" },
      take: pageSize,
      skip: (page - 1) * pageSize,
      include: {
        project: {
          select: {
            id: true,
            name: true,
            leader: { select: { id: true, name: true } },
          },
        },
        projectPhase: { select: { id: true, phaseCode: true, phaseName: true } },
        submitter: { select: { id: true, name: true } },
        approver: { select: { id: true, name: true } },
        attachments: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            fileName: true,
            fileUrl: true,
            storageKey: true,
            fileSize: true,
            mimeType: true,
            uploadedAt: true,
            uploadedBy: { select: { id: true, name: true } },
          },
        },
      },
    }),
    prisma.projectStageSubmission.count({ where }),
    prisma.projectStageSubmission.count({
      where: { ...where, status: ProjectStageSubmissionStatus.PENDING },
    }),
    prisma.projectStageSubmission.count({
      where: { ...where, status: ProjectStageSubmissionStatus.APPROVED },
    }),
    prisma.projectStageSubmission.count({
      where: { ...where, status: ProjectStageSubmissionStatus.REJECTED },
    }),
  ]);

  return {
    data: submissions.map((submission) => ({
      id: submission.id,
      type: "project",
      instance_id: submission.id,
      serial_number: `${submission.projectPhase.phaseCode}-${submission.id.slice(-6)}`,
      applicant_id: submission.submitterId,
      applicant_name: submission.submitter.name,
      status: submission.status,
      current_approver: JSON.stringify([submission.project.leader.name]),
      created_at: submission.submittedAt.getTime(),
      detail: {
        project_id: submission.project.id,
        project_name: submission.project.name,
        phase_id: submission.projectPhase.id,
        phase_code: submission.projectPhase.phaseCode,
        phase_name: submission.projectPhase.phaseName,
        description: submission.description,
        reject_reason: submission.rejectReason,
        reviewed_at: submission.reviewedAt?.getTime() ?? null,
        approver_name: submission.approver?.name ?? null,
        attachments: submission.attachments.map(projectStageAttachmentPayload),
      },
    })),
    total,
    stats: { total, pending, approved, rejected },
  };
}

function nextBusinessPhaseCode(phaseCode: string) {
  const match = /^S(\d+)$/.exec(phaseCode);
  if (!match) return null;
  const next = Number(match[1]) + 1;
  return next <= 12 ? `S${next}` : null;
}

function projectStageAttachmentPayload(attachment: {
  id: string;
  fileName: string;
  fileUrl: string;
  storageKey: string | null;
  fileSize: number | null;
  mimeType: string | null;
  uploadedAt: Date | null;
  uploadedBy: { id: string; name: string } | null;
}) {
  return {
    id: attachment.id,
    fileName: attachment.fileName,
    fileUrl: attachment.fileUrl,
    storageKey: attachment.storageKey,
    downloadUrl: attachment.storageKey
      ? buildProjectStageAttachmentDownloadUrl(attachment.id)
      : null,
    fileSize: attachment.fileSize,
    mimeType: attachment.mimeType,
    uploadedAt: attachment.uploadedAt,
    uploadedBy: attachment.uploadedBy,
  };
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

  if (filter?.customerType) {
    where.customerType = filter.customerType;
  }
  if (filter?.requirementClarity) {
    where.requirementClarity = filter.requirementClarity;
  }
  if (filter?.budgetStatus) {
    where.budgetStatus = filter.budgetStatus;
  }
  if (filter?.salesStage) {
    where.salesStage = filter.salesStage;
  }
  if (filter?.horizontalStatus) {
    where.horizontalStatus = filter.horizontalStatus;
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
            Customer: { select: { id: true, name: true } },
            phases: {
              where: { phaseCode: { startsWith: "S" } },
              select: { phaseCode: true, phaseName: true, status: true },
            },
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
          Customer: { select: { id: true, name: true } },
          phases: {
            where: { phaseCode: { startsWith: "S" } },
            select: { phaseCode: true, phaseName: true, status: true },
          },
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
    externalProjectName: project.externalProjectName,
    customerNameSnapshot: project.customerNameSnapshot,
    customerType: project.customerType,
    requirementClarity: project.requirementClarity,
    budgetStatus: project.budgetStatus,
    salesStage: project.salesStage,
    horizontalStatus: project.horizontalStatus,
    status: project.status,
    category: project.category,
    leader: project.leader,
    customer: project.Customer,
    currentStage: getCurrentBusinessStage(project.phases),
    _count: project._count
  }));

  return { projects: mappedProjects, total, page, pageSize };
}

export type ProjectDetailData = {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  externalProjectName: string | null;
  customerNameSnapshot: string | null;
  customerType: string | null;
  requirementClarity: string | null;
  budgetStatus: string | null;
  salesStage: string | null;
  horizontalStatus: string | null;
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
    stageGoal: string | null;
    nextStageGoal: string | null;
    deliverables: string | null;
    arResponsibilities: string | null;
    collaborativeRoles: string | null;
    companyExperienceNotes: string | null;
    startDate: Date | null;
    endDate: Date | null;
    status: PhaseStatus;
    latestSubmission: {
      id: string;
      status: ProjectStageSubmissionStatus;
      description: string | null;
      rejectReason: string | null;
      submittedAt: Date;
      reviewedAt: Date | null;
      submitter: { id: string; name: string };
      approver: { id: string; name: string } | null;
      attachments: Array<{
        id: string;
        fileName: string;
        fileUrl: string;
        storageKey: string | null;
        downloadUrl: string | null;
        fileSize: number | null;
        mimeType: string | null;
        uploadedAt: Date | null;
        uploadedBy: { id: string; name: string } | null;
      }>;
    } | null;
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
          submissions: {
            orderBy: { submittedAt: "desc" },
            take: 1,
            include: {
              submitter: { select: { id: true, name: true } },
              approver: { select: { id: true, name: true } },
              attachments: {
                orderBy: { createdAt: "asc" },
                select: {
                  id: true,
                  fileName: true,
                  fileUrl: true,
                  storageKey: true,
                  fileSize: true,
                  mimeType: true,
                  uploadedAt: true,
                  uploadedBy: { select: { id: true, name: true } },
                },
              },
            },
          },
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
    externalProjectName: project.externalProjectName,
    customerNameSnapshot: project.customerNameSnapshot,
    customerType: project.customerType,
    requirementClarity: project.requirementClarity,
    budgetStatus: project.budgetStatus,
    salesStage: project.salesStage,
    horizontalStatus: project.horizontalStatus,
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
      stageGoal: phase.stageGoal,
      nextStageGoal: phase.nextStageGoal,
      deliverables: phase.deliverables,
      arResponsibilities: phase.arResponsibilities,
      collaborativeRoles: phase.collaborativeRoles,
      companyExperienceNotes: phase.companyExperienceNotes,
      startDate: phase.startDate,
      endDate: phase.endDate,
      status: phase.status,
      latestSubmission: phase.submissions[0]
        ? {
            id: phase.submissions[0].id,
            status: phase.submissions[0].status,
            description: phase.submissions[0].description,
            rejectReason: phase.submissions[0].rejectReason,
            submittedAt: phase.submissions[0].submittedAt,
            reviewedAt: phase.submissions[0].reviewedAt,
            submitter: phase.submissions[0].submitter,
            approver: phase.submissions[0].approver,
            attachments: phase.submissions[0].attachments.map(projectStageAttachmentPayload),
          }
        : null,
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
