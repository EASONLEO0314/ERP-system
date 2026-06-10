import * as XLSX from "xlsx";
import { NextRequest, NextResponse } from "next/server";
import { ProjectStatus } from "@prisma/client";
import { requireSessionUser } from "@/lib/auth";
import { PROJECT_STATUS_LABELS } from "@/lib/config";
import { assertCanViewScopedAnalytics } from "@/lib/permissions";
import { buildReportItemWhere } from "@/lib/reports-aggregation";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/dates";

export async function GET(request: NextRequest) {
  try {
    const user = await requireSessionUser();
    await assertCanViewScopedAnalytics(user);

    const { searchParams } = request.nextUrl;
    const projectStatusParam = searchParams.get("projectStatus");
    const projectStatus =
      projectStatusParam &&
      Object.values(ProjectStatus).includes(projectStatusParam as ProjectStatus)
        ? (projectStatusParam as ProjectStatus)
        : undefined;

    const where = await buildReportItemWhere(user, {
      startDate: searchParams.get("startDate") ?? undefined,
      endDate: searchParams.get("endDate") ?? undefined,
      projectId: searchParams.get("projectId") ?? undefined,
      userId: searchParams.get("userId") ?? undefined,
      departmentId: searchParams.get("departmentId") ?? undefined,
      categoryId: searchParams.get("categoryId") ?? undefined,
      projectStatus,
    });

    if ("id" in where && where.id === "none") {
      return NextResponse.json({ error: "无可导出数据" }, { status: 404 });
    }

    const items = await prisma.dailyReportItem.findMany({
      where,
      include: {
        workStatus: { select: { name: true } },
        project: {
          select: {
            name: true,
            code: true,
            status: true,
            leader: { select: { name: true } },
            category: { select: { name: true } },
          },
        },
        report: {
          include: {
            filledBy: { select: { name: true } },
            user: {
              select: {
                name: true,
                department: { select: { name: true } },
              },
            },
          },
        },
      },
      orderBy: [{ report: { reportDate: "desc" } }, { id: "asc" }],
    });

    const rows = items.map((item) => ({
      人员: item.report.user.name,
      部门: item.report.user.department?.name ?? "",
      日期: formatDate(item.report.reportDate),
      工作状态: item.workStatus.name,
      项目名称: item.project.name,
      项目编号: item.project.code ?? "",
      项目分类: item.project.category.name,
      项目状态: PROJECT_STATUS_LABELS[item.project.status],
      项目负责人: item.project.leader.name,
      工时: item.hours,
      代填人: item.report.filledBy?.name ?? "",
      工作内容: item.content,
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "日报统计RAW");
    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

    return new NextResponse(buffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="daily-reports-${formatDate(new Date())}.xlsx"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "无权导出" }, { status: 403 });
  }
}
