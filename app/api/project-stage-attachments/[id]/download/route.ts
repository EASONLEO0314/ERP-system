import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errors";
import { getProjectStageAttachmentDownload } from "@/lib/project-stage-attachments";

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const user = await requireSessionUser();
    const download = await getProjectStageAttachmentDownload(params.id, user);
    return new NextResponse(download.fileBuffer, {
      headers: {
        "Content-Type": download.mimeType,
        "Content-Disposition": contentDisposition(download.fileName),
      },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: getErrorMessage(error) },
      { status: 403 },
    );
  }
}

function contentDisposition(fileName: string) {
  const fallback = fileName.replace(/[^\x20-\x7E]/g, "_").replace(/"/g, "_");
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}
