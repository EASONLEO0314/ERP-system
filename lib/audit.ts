import { prisma } from "@/lib/prisma";

type AuditLogInput = {
  userId: string;
  resource: string;
  action: string;
  recordId?: string | null;
  before?: unknown;
  after?: unknown;
};

export async function writeAuditLog(input: AuditLogInput) {
  await prisma.auditLog.create({
    data: {
      userId: input.userId,
      resource: input.resource,
      action: input.action,
      recordId: input.recordId ?? null,
      before: input.before != null ? JSON.stringify(input.before) : null,
      after: input.after != null ? JSON.stringify(input.after) : null,
    },
  });
}
