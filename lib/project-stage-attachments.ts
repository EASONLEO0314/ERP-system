import { randomBytes } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { canViewProject, type SessionUser } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export const MAX_PROJECT_STAGE_ATTACHMENT_SIZE_BYTES = 20 * 1024 * 1024;
export const MAX_PROJECT_STAGE_ATTACHMENT_COUNT = 10;
export const ALLOWED_PROJECT_STAGE_ATTACHMENT_EXTENSIONS = new Set([
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".png",
  ".jpg",
  ".jpeg",
  ".zip",
]);

const STORAGE_ROOT = path.join(process.cwd(), "storage", "project-stage-attachments");

export type StoredProjectStageAttachment = {
  fileName: string;
  storageKey: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string | null;
};

export function assertProjectStageAttachmentAllowed(file: File) {
  if (file.size <= 0) {
    throw new ValidationError(`附件 ${file.name || "未命名文件"} 为空`);
  }
  if (file.size > MAX_PROJECT_STAGE_ATTACHMENT_SIZE_BYTES) {
    throw new ValidationError(`附件 ${file.name} 超过 20MB 限制`);
  }

  const extension = path.extname(file.name).toLowerCase();
  if (!ALLOWED_PROJECT_STAGE_ATTACHMENT_EXTENSIONS.has(extension)) {
    throw new ValidationError(`附件 ${file.name} 类型不支持`);
  }
}

export async function writeProjectStageAttachmentFile(
  submissionId: string,
  file: File,
): Promise<StoredProjectStageAttachment> {
  assertProjectStageAttachmentAllowed(file);
  await mkdir(STORAGE_ROOT, { recursive: true });

  const originalName = sanitizeOriginalFileName(file.name);
  const extension = path.extname(originalName).toLowerCase();
  const storedFileName = `${submissionId}-${Date.now()}-${randomBytes(8).toString("hex")}${extension}`;
  const storageKey = storedFileName;
  const targetPath = attachmentPath(storageKey);
  const bytes = Buffer.from(await file.arrayBuffer());
  await writeFile(targetPath, bytes);

  return {
    fileName: originalName,
    storageKey,
    fileUrl: buildProjectStageAttachmentDownloadUrl(storageKey),
    fileSize: file.size,
    mimeType: file.type || null,
  };
}

export async function removeProjectStageAttachmentFile(storageKey: string | null | undefined) {
  if (!storageKey) return;
  try {
    await unlink(attachmentPath(storageKey));
  } catch {
    // Best-effort cleanup only; failed cleanup must not hide the original upload error.
  }
}

export function buildProjectStageAttachmentDownloadUrl(idOrStorageKey: string) {
  return `/api/project-stage-attachments/${encodeURIComponent(idOrStorageKey)}/download`;
}

export async function getProjectStageAttachmentDownload(
  attachmentId: string,
  user: SessionUser,
) {
  const attachment = await prisma.projectStageAttachment.findUnique({
    where: { id: attachmentId },
    include: {
      submission: {
        select: {
          project: { select: { id: true, leaderId: true } },
        },
      },
    },
  });

  if (!attachment) {
    throw new NotFoundError("附件不存在");
  }
  if (!(await canViewProject(user, attachment.submission.project))) {
    throw new ForbiddenError("无权下载该附件");
  }
  if (!attachment.storageKey) {
    throw new ValidationError("历史链接附件不支持受控下载");
  }

  const fileBuffer = await readFile(attachmentPath(attachment.storageKey));
  return {
    fileName: attachment.fileName,
    mimeType: attachment.mimeType || "application/octet-stream",
    fileBuffer,
  };
}

function sanitizeOriginalFileName(fileName: string) {
  const baseName = path.basename(fileName || "attachment");
  return baseName.replace(/[\\/:*?"<>|]/g, "_").slice(0, 200) || "attachment";
}

function attachmentPath(storageKey: string) {
  const safeName = path.basename(storageKey);
  if (safeName !== storageKey) {
    throw new ValidationError("附件路径无效");
  }
  return path.join(STORAGE_ROOT, safeName);
}
