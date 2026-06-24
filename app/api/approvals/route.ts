import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth";
import {
  mergeApprovalProcessRecords,
  processSyncedApprovals,
  type SyncedApproval,
} from "@/lib/feishu-approval-processing";
import { getProjectStageSubmissionsForApprovalCenter } from "@/lib/actions/projects";

function isSyncedApproval(value: unknown): value is SyncedApproval {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.type === "string" && typeof record.instance_id === "string";
}

export async function GET(request: NextRequest) {
  try {
    await requireSessionUser();
  } catch {
    return NextResponse.json(
      { code: -1, msg: "未登录" },
      { status: 401 },
    );
  }

  const upstream = (
    process.env.APPROVAL_SYNC_URL || "http://localhost:8001"
  ).replace(/\/+$/, "");

  // Forward known query params to the upstream service
  const allowed = ["type", "page", "page_size", "status"] as const;
  const params = new URLSearchParams();
  for (const key of allowed) {
    const value = request.nextUrl.searchParams.get(key);
    if (value) params.set(key, value);
  }

  const typeParam = request.nextUrl.searchParams.get("type");
  if (typeParam === "project") {
    const status = request.nextUrl.searchParams.get("status");
    const page = Number(request.nextUrl.searchParams.get("page") ?? "1");
    const pageSize = Number(request.nextUrl.searchParams.get("page_size") ?? "20");
    const result = await getProjectStageSubmissionsForApprovalCenter({
      status,
      page,
      pageSize,
    });
    return NextResponse.json({
      code: 0,
      data: result.data,
      total: result.total,
      stats: result.stats,
    });
  }

  const typeQs = typeParam ? `type=${encodeURIComponent(typeParam)}` : "";
  const base = `${upstream}/api/approvals`;

  // Build stats URLs: type-only for total, type+status for each count
  const statUrl = (status?: string) => {
    const parts = [typeQs, status ? `status=${status}` : "", "page_size=1"];
    return `${base}?${parts.filter(Boolean).join("&")}`;
  };

  const safeTotal = async (url: string): Promise<number> => {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
      const j = await r.json();
      return typeof j.total === "number" ? j.total : 0;
    } catch {
      return 0;
    }
  };

  // Parallel: original data request + 4 stats queries
  const dataUrl = `${base}?${params.toString()}`;

  try {
    const [dataRes, totalAll, totalPending, totalApproved, totalRejected] =
      await Promise.all([
        fetch(dataUrl, { signal: AbortSignal.timeout(5000) }),
        safeTotal(`${base}?${typeQs}`),
        safeTotal(statUrl("PENDING")),
        safeTotal(statUrl("APPROVED")),
        safeTotal(statUrl("REJECTED")),
      ]);

    const body = await dataRes.json();
    const syncedApprovals = Array.isArray(body.data)
      ? body.data.filter(isSyncedApproval)
      : [];
    if (syncedApprovals.length > 0) {
      await processSyncedApprovals(syncedApprovals);
    }
    const data = Array.isArray(body.data)
      ? await mergeApprovalProcessRecords(syncedApprovals)
      : body.data;

    return NextResponse.json({
      ...body,
      data,
      stats: {
        total: totalAll,
        pending: totalPending,
        approved: totalApproved,
        rejected: totalRejected,
      },
    });
  } catch {
    return NextResponse.json(
      { code: -1, msg: "审批同步服务未启动" },
      { status: 502 },
    );
  }
}
