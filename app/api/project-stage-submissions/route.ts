import { NextRequest, NextResponse } from "next/server";
import { PhaseStatus, ProjectStageSubmissionStatus } from "@prisma/client";
import { requireSessionUser } from "@/lib/auth";
import { ForbiddenError, getErrorMessage, ValidationError } from "@/lib/errors";
import {
  MAX_PROJECT_STAGE_ATTACHMENT_COUNT,
  removeProjectStageAttachmentFile,
  writeProjectStageAttachmentFile,
} from "@/lib/project-stage-attachments";
import { assertCanEditProject } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const savedStorageKeys: string[] = [];
  let submissionId: string | null = null;

  try {
    const user = await requireSessionUser();
    const formData = await request.formData();
    const phaseId = String(formData.get("phaseId") ?? "");
    const description = optionalText(String(formData.get("description") ?? ""));
    const attachments = formData
      .getAll("attachments")
      .filter((value): value is File => value instanceof File && value.size > 0);

    if (!phaseId) {
      throw new ValidationError("请选择项目阶段");
    }
    if (attachments.length > MAX_PROJECT_STAGE_ATTACHMENT_COUNT) {
      throw new ValidationError(`最多提交 ${MAX_PROJECT_STAGE_ATTACHMENT_COUNT} 个附件`);
    }

    const phase = await prisma.projectPhase.findUnique({
      where: { id: phaseId },
      include: {
        project: {
          select: {
            id: true,
            leaderId: true,
            category: { select: { templateKey: true } },
            members: { select: { userId: true } },
          },
        },
      },
    });

    if (!phase) {
      throw new ValidationError("阶段不存在");
    }
    if (phase.project.category.templateKey !== "BUSINESS") {
      throw new ValidationError("只有业务类型项目可以提交阶段审批");
    }
    if (phase.status !== PhaseStatus.IN_PROGRESS && phase.status !== PhaseStatus.REJECTED) {
      throw new ValidationError("只有进行中或已打回的阶段可以提交审批");
    }

    let canEditProject = false;
    try {
      await assertCanEditProject(user, phase.projectId);
      canEditProject = true;
    } catch {
      canEditProject = false;
    }
    const isProjectMember =
      phase.project.leaderId === user.id ||
      phase.project.members.some((member) => member.userId === user.id);
    if (!canEditProject && !isProjectMember) {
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

    const submission = await prisma.projectStageSubmission.create({
      data: {
        projectId: phase.projectId,
        projectPhaseId: phase.id,
        submitterId: user.id,
        description,
      },
      select: { id: true },
    });
    submissionId = submission.id;

    const storedAttachments = [];
    for (const file of attachments) {
      const stored = await writeProjectStageAttachmentFile(submission.id, file);
      savedStorageKeys.push(stored.storageKey);
      storedAttachments.push(stored);
    }

    if (storedAttachments.length > 0) {
      await prisma.projectStageAttachment.createMany({
        data: storedAttachments.map((attachment) => ({
          submissionId: submission.id,
          fileName: attachment.fileName,
          fileUrl: attachment.fileUrl,
          storageKey: attachment.storageKey,
          fileSize: attachment.fileSize,
          mimeType: attachment.mimeType,
          uploadedById: user.id,
          uploadedAt: new Date(),
        })),
      });
    }

    if (phase.status === PhaseStatus.REJECTED) {
      await prisma.projectPhase.update({
        where: { id: phase.id },
        data: { status: PhaseStatus.IN_PROGRESS },
      });
    }

    return NextResponse.json({ success: true, submissionId: submission.id });
  } catch (error) {
    for (const storageKey of savedStorageKeys) {
      await removeProjectStageAttachmentFile(storageKey);
    }
    if (submissionId) {
      await prisma.projectStageSubmission.delete({ where: { id: submissionId } }).catch(() => null);
    }
    return NextResponse.json(
      { success: false, message: getErrorMessage(error) },
      { status: 400 },
    );
  }
}

function optionalText(value: string | null | undefined) {
  return value?.trim() || null;
}
