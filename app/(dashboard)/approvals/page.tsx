"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, ShoppingCart, Home, FolderKanban } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  LabeledSelectValue,
  SelectTrigger,
} from "@/components/ui/select";
import { buildSelectItems } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { reviewProjectStageSubmission } from "@/lib/actions/projects";

const SYNC_API = "/api/approvals";

const APPROVAL_TYPES: Record<string, string> = {
  purchase: "采购申请",
  home_office: "居家办公",
  leave: "请假申请",
  overtime: "加班审批",
  invoice: "开票申请",
  expense: "费用报销",
  payment: "付款申请",
  seal: "用章用印",
  project: "项目审批",
};

type ExpenseItem = {
  item_name?: string;
  spec?: string;
  quantity?: number;
  amount?: number;
  date?: string;
};

type HomeOfficeDetail = {
  reason?: string;
  date_start?: string;
  date_end?: string;
  date_interval?: number;
  contact_names?: string[];
  phone?: string;
};

type LeaveDetail = {
  leave_type?: string;
  date_start?: string;
  date_end?: string;
  date_interval?: string;
  unit?: string;
  reason?: string;
};

type OvertimeDetail = {
  date_start?: string;
  date_end?: string;
  hours?: number | string;
  interval?: number | string;
  unit?: string;
  reason?: string;
  convert_to_comp_time?: boolean;
};

type InvoiceDetail = {
  project_name?: string;
  invoice_type?: string;
  customer_type?: string;
  payment_date?: string;
  items?: InvoiceItem[];
  attachments?: string[];
};

type InvoiceItem = {
  company_name?: string;
  tax_id?: string;
  amount?: number;
};

type ExpenseDetail = {
  expense_type?: string;
  reason?: string;
  total_amount?: number;
  department?: string;
  items?: ExpenseItem[];
  attachments?: string[];
};

type PaymentDetail = {
  reason?: string;
  amount?: number;
  apply_date?: string;
  due_date?: string;
  account_name?: string;
  account_no?: string;
  bank_name?: string;
  attachments?: string[];
};

type SealDetail = {
  reason?: string;
  seal_date?: string;
  seal_type?: string;
  file_name?: string;
  file_count?: number;
  attachments?: string[];
};

type ProjectApprovalDetail = {
  project_id?: string;
  project_name?: string;
  phase_id?: string;
  phase_code?: string;
  phase_name?: string;
  description?: string | null;
  reject_reason?: string | null;
  reviewed_at?: number | null;
  approver_name?: string | null;
  attachments?: Array<{
    id: string;
    fileName: string;
    fileUrl: string;
    storageKey: string | null;
    downloadUrl: string | null;
    fileSize: number | null;
    mimeType: string | null;
    uploadedAt: string | number | null;
    uploadedBy: { id: string; name: string } | null;
  }>;
};

type PurchaseDetail = {
  expense_items?: ExpenseItem[];
  purchase_item?: string;
  quantity?: number;
  unit_price?: number;
  total_amount?: number;
  supplier?: string;
  purchase_reason?: string;
  department?: string;
};

type Approval = {
  id: number | string;
  type: string;
  instance_id: string;
  serial_number: string;
  applicant_id?: string;
  applicant_name: string;
  status: string;
  detail: PurchaseDetail | HomeOfficeDetail | LeaveDetail | OvertimeDetail | InvoiceDetail | ExpenseDetail | PaymentDetail | SealDetail | ProjectApprovalDetail;
  current_approver: string;
  created_at: number;
  businessProcess?: {
    processStatus: "PENDING" | "PROCESSED" | "FAILED" | "REVOKED" | "IGNORED";
    processError: string | null;
    linkedLeaveRecordId: string | null;
    linkedReportItemId: string | null;
    linkedBalanceLedgerId: string | null;
  } | null;
};

const STATUS_MAP: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  PENDING: { label: "待审批", variant: "secondary" },
  APPROVED: { label: "已通过", variant: "default" },
  REJECTED: { label: "已拒绝", variant: "destructive" },
  CANCELED: { label: "已撤回", variant: "outline" },
};

function formatTime(ts: number) {
  if (!ts) return "-";
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function fmtDate(iso?: string) {
  if (!iso) return "-";
  return iso.slice(0, 10);
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function formatAttachmentTime(value: string | number | null | undefined) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return formatTime(date.getTime());
}

function parseApprovers(json: string) {
  try {
    return JSON.parse(json).join("、");
  } catch {
    return json || "-";
  }
}

const PROCESS_STATUS_LABELS: Record<string, string> = {
  PENDING: "未处理",
  PROCESSED: "已处理",
  FAILED: "处理失败",
  REVOKED: "已撤回",
  IGNORED: "已忽略",
};

type FilterStatus = "" | "PENDING" | "APPROVED" | "REJECTED" | "CANCELED";

export default function ApprovalsPage() {
  const [approvalType, setApprovalType] = useState("purchase");
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
 const [filterStatus, setFilterStatus] = useState<FilterStatus>("");
 const [filterKeyword, setFilterKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 20;
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const fetchApprovals = useCallback(async (type: string, p: number = 1) => {
    try {
      setLoading(true);
      const statusParam = filterStatus ? `&status=${filterStatus}` : "";
      const res = await fetch(`${SYNC_API}?type=${type}&page=${p}&page_size=${pageSize}${statusParam}`);
      if (!res.ok) throw new Error("同步服务未启动");
      const data = await res.json();
      if (data.code === 0) {
        setApprovals(data.data);
        setTotal(data.total ?? data.data.length);
        if (data.stats) {
          setStats(data.stats);
        }
        setPage(p);
        setError("");
      } else {
        setError(data.msg || "数据获取失败");
      }
    } catch {
      setError("无法连接同步服务，请确认 Python 服务已启动");
    } finally {
      setLoading(false);
    }
  }, [filterStatus, pageSize]);

  useEffect(() => {
    setPage(1);
    setStats({ total: 0, pending: 0, approved: 0, rejected: 0 });
    fetchApprovals(approvalType, 1);
    setExpandedIds(new Set());
  }, [approvalType, filterStatus, fetchApprovals]);

  function toggleExpand(id: number | string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      const key = String(id);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function reviewProjectApproval(approval: Approval, decision: "APPROVED" | "REJECTED") {
    const id = String(approval.id);
    try {
      setReviewingId(id);
      const result = await reviewProjectStageSubmission({
        submissionId: id,
        decision,
        rejectReason: rejectReasons[id] ?? "",
      });
      if (result.success) {
        setRejectReasons((current) => ({ ...current, [id]: "" }));
        fetchApprovals(approvalType, page);
      } else {
        alert(result.message);
      }
    } finally {
      setReviewingId(null);
    }
  }

  async function retryBusinessProcess(approval: Approval) {
    const res = await fetch("/api/approvals/process", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(approval),
    });
    if (res.ok) {
      fetchApprovals(approvalType, page);
    }
  }

  const filtered = useMemo(() => {
    if (!filterKeyword) return approvals;
    const kw = filterKeyword.toLowerCase();
    return approvals.filter((a) => {
      const haystack = [a.serial_number, a.applicant_name, a.status].join(" ").toLowerCase();
      return haystack.includes(kw);
    });
  }, [approvals, filterKeyword]);

  const typeItems = buildSelectItems(
    Object.entries(APPROVAL_TYPES) as [string, string][]
  );
  const filterStatusItems = buildSelectItems([
    ["", "全部状态"] as [string, string],
    ["PENDING", "待审批"] as [string, string],
    ["APPROVED", "已通过"] as [string, string],
    ["REJECTED", "已拒绝"] as [string, string],
    ["CANCELED", "已撤回"] as [string, string],
  ]);

  return (
    <>
      <AppHeader
        title="审批中心"
        description="飞书审批数据同步展示"
      />

      <div className="space-y-4 p-4 sm:p-6">
        {/* 类型切换 + 统计 */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="space-y-1">
            <Label>审批类型</Label>
            <Select
              value={approvalType}
              items={typeItems}
              onValueChange={(v) => {
                setApprovalType(v ?? "purchase");
                setFilterStatus("");
                setFilterKeyword("");
                setExpandedIds(new Set());
              }}
            >
              <SelectTrigger className="w-40">
                <LabeledSelectValue items={typeItems} placeholder="选择类型" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(APPROVAL_TYPES).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex gap-3 ml-auto">
            <Card className="px-4 py-2 text-center min-w-[80px]">
              <p className="text-xs text-muted-foreground">全部</p>
              <p className="text-xl font-semibold">{stats.total}</p>
            </Card>
            <Card className="px-4 py-2 text-center min-w-[80px]">
              <p className="text-xs text-muted-foreground">待审批</p>
              <p className="text-xl font-semibold text-amber-600">{stats.pending}</p>
            </Card>
            <Card className="px-4 py-2 text-center min-w-[80px]">
              <p className="text-xs text-muted-foreground">已通过</p>
              <p className="text-xl font-semibold text-emerald-600">{stats.approved}</p>
            </Card>
            <Card className="px-4 py-2 text-center min-w-[80px]">
              <p className="text-xs text-muted-foreground">已拒绝</p>
              <p className="text-xl font-semibold text-destructive">{stats.rejected}</p>
            </Card>
          </div>
        </div>

        {/* 筛选 */}
        <Card>
          <CardContent className="grid gap-3 pt-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label>状态</Label>
              <Select
                value={filterStatus}
                items={filterStatusItems}
                onValueChange={(value) => setFilterStatus((value ?? "") as FilterStatus)}
              >
                <SelectTrigger className="w-full">
                  <LabeledSelectValue items={filterStatusItems} placeholder="全部状态" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">全部状态</SelectItem>
                  <SelectItem value="PENDING">待审批</SelectItem>
                  <SelectItem value="APPROVED">已通过</SelectItem>
                  <SelectItem value="REJECTED">已拒绝</SelectItem>
                  <SelectItem value="CANCELED">已撤回</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="filter-keyword">关键词</Label>
              <Input
                id="filter-keyword"
                placeholder="编号 / 申请人"
                value={filterKeyword}
                onChange={(e) => setFilterKeyword(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <Button variant="outline" onClick={() => fetchApprovals(approvalType, page)}>
                刷新数据
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* 错误提示 */}
        {error && (
          <Card className="border-destructive/50 bg-destructive/5">
            <CardContent className="py-4 text-sm text-destructive">{error}</CardContent>
          </Card>
        )}

        {/* 表格 */}
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10" />
                <TableHead>审批编号</TableHead>
                <TableHead>{approvalType === "purchase" ? "采购事由" : approvalType === "leave" ? "假期类型" : approvalType === "invoice" ? "项目名称" : approvalType === "expense" ? "报销事由" : approvalType === "payment" ? "付款事由" : approvalType === "seal" ? "用章事由" : approvalType === "project" ? "项目 / 阶段" : "申请原因"}</TableHead>
                <TableHead>申请人</TableHead>
                {approvalType === "purchase" && <TableHead>金额合计</TableHead>}
                {approvalType === "expense" && <TableHead>金额合计</TableHead>}
                {approvalType === "payment" && <TableHead>付款金额</TableHead>}
                {approvalType === "seal" && <TableHead>印章类型</TableHead>}
                {approvalType === "home_office" && <TableHead>日期</TableHead>}
                {approvalType === "leave" && <TableHead>起止日期</TableHead>}
                {approvalType === "invoice" && <TableHead>发票类型</TableHead>}
                {approvalType === "project" && <TableHead>阶段</TableHead>}
                {approvalType === "payment" && <TableHead>最晚付款日</TableHead>}
                {approvalType === "seal" && <TableHead>文件数量</TableHead>}
                <TableHead>状态</TableHead>
                <TableHead className="text-right">提交时间</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && (
                <TableRow>
                  <TableCell colSpan={approvalType === "payment" || approvalType === "seal" ? 8 : 7} className="py-10 text-center text-muted-foreground">
                    加载中...
                  </TableCell>
                </TableRow>
              )}

              {!loading && !error && filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={approvalType === "payment" || approvalType === "seal" ? 8 : 7} className="py-10 text-center text-muted-foreground">
                    {approvalType === "purchase" ? (
                      <ShoppingCart className="mx-auto mb-2 h-8 w-8 opacity-30" />
                    ) : approvalType === "project" ? (
                      <FolderKanban className="mx-auto mb-2 h-8 w-8 opacity-30" />
                    ) : (
                      <Home className="mx-auto mb-2 h-8 w-8 opacity-30" />
                    )}
                    {approvals.length === 0 ? "暂无审批数据" : "无匹配数据"}
                  </TableCell>
                </TableRow>
              )}

              {!loading &&
                filtered.map((a) => {
                  const expanded = expandedIds.has(String(a.id));
                  const status = STATUS_MAP[a.status] || { label: a.status, variant: "secondary" as const };
                  const detail = a.detail || {};
                  const isPurchase = a.type === "purchase";
                  const isLeave = a.type === "leave";
                  const isOvertime = a.type === "overtime";
                  const isInvoice = a.type === "invoice";
                  const isExpense = a.type === "expense";
                  const isPayment = a.type === "payment";
                  const isSeal = a.type === "seal";
                  const isProject = a.type === "project";
                  const purchaseDetail = detail as PurchaseDetail;
                  const homeDetail = detail as HomeOfficeDetail;
                  const leaveDetail = detail as LeaveDetail;
                  const overtimeDetail = detail as OvertimeDetail;
                  const invoiceDetail = detail as InvoiceDetail;
                  const expenseDetail = detail as ExpenseDetail;
                  const paymentDetail = detail as PaymentDetail;
                  const sealDetail = detail as SealDetail;
                  const projectDetail = detail as ProjectApprovalDetail;

                  // purchase 字段
                  const purchaseReason = purchaseDetail.purchase_reason || "无标题";
                  const expenseItems = purchaseDetail.expense_items || [];
                  const totalAmount = expenseItems.reduce((s, i) => s + (i.amount ?? 0), 0);

                  // home_office 字段
                  const homeReason = homeDetail.reason || "无原因";

                  // leave 字段
                  const leaveType = leaveDetail.leave_type || "请假";
                  const leaveDateRange = leaveDetail.date_start && leaveDetail.date_end
                    ? `${fmtDate(leaveDetail.date_start)} ~ ${fmtDate(leaveDetail.date_end)}`
                    : fmtDate(leaveDetail.date_start) || "-";
                  const overtimeHours = overtimeDetail.hours ?? overtimeDetail.interval ?? "-";

                  // invoice 字段
                  const invoiceItems = invoiceDetail.items || [];
                  const invoiceTotal = invoiceItems.reduce((s, i) => s + (i.amount ?? 0), 0);
                  const invoiceProject = invoiceDetail.project_name || "无项目名";

                  // expense 字段
                  const expenseDetailItems = expenseDetail.items || [];
                  const expenseTotal = expenseDetail.total_amount || expenseDetailItems.reduce((s, i) => s + (i.amount ?? 0), 0);
                  const expenseReason = expenseDetail.reason || expenseDetail.expense_type || "报销";

                  // payment 字段
                  const paymentReason = paymentDetail.reason || "付款";
                  const paymentAmount = paymentDetail.amount;

                  // seal 字段
                  const sealReason = sealDetail.reason || "用章";
                  const sealType = sealDetail.seal_type || "-";
                  const sealCount = sealDetail.file_count;

                  return (
                    <Fragment key={a.id}>
                      <TableRow
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => toggleExpand(a.id)}
                      >
                        <TableCell>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleExpand(a.id);
                            }}
                          >
                            {expanded ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </Button>
                        </TableCell>
                        <TableCell className="font-mono text-xs">{a.serial_number || a.instance_id}</TableCell>
                        <TableCell className="max-w-48 truncate font-medium">
                          {isPurchase ? purchaseReason : isLeave ? leaveType : isOvertime ? overtimeDetail.reason || "加班审批" : isInvoice ? invoiceProject : isExpense ? expenseReason : isPayment ? paymentReason : isSeal ? sealReason : isProject ? projectDetail.project_name || "项目审批" : homeReason}
                        </TableCell>
                        <TableCell>{a.applicant_name}</TableCell>
                        {isPurchase && (
                          <TableCell className="font-mono">¥{totalAmount.toLocaleString()}</TableCell>
                        )}
                        {isExpense && (
                          <TableCell className="font-mono">¥{expenseTotal.toLocaleString()}</TableCell>
                        )}
                        {isPayment && paymentAmount != null && (
                          <TableCell className="font-mono">¥{paymentAmount.toLocaleString()}</TableCell>
                        )}
                        {isPayment && paymentAmount == null && (
                          <TableCell className="text-xs text-muted-foreground">-</TableCell>
                        )}
                        {isSeal && (
                          <TableCell className="text-xs">{sealType}</TableCell>
                        )}
                        {!isPurchase && !isLeave && !isOvertime && !isPayment && !isSeal && !isProject && (
                          <TableCell className="text-xs">{fmtDate(homeDetail.date_start)}</TableCell>
                        )}
                        {isLeave && (
                          <TableCell className="text-xs">{leaveDateRange}</TableCell>
                        )}
                        {isOvertime && (
                          <TableCell className="text-xs">{overtimeHours}{overtimeDetail.unit || "h"}</TableCell>
                        )}
                        {isInvoice && (
                          <TableCell className="text-xs">{invoiceDetail.invoice_type || "-"}</TableCell>
                        )}
                        {isProject && (
                          <TableCell className="text-xs">
                            {[projectDetail.phase_code, projectDetail.phase_name].filter(Boolean).join(" ")}
                          </TableCell>
                        )}
                        {isPayment && (
                          <TableCell className="text-xs">{fmtDate(paymentDetail.due_date)}</TableCell>
                        )}
                        {isSeal && (
                          <TableCell className="text-xs">{sealCount ?? "-"}</TableCell>
                        )}
                        <TableCell>
                          <Badge variant={status.variant}>{status.label}</Badge>
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">
                          {formatTime(a.created_at)}
                        </TableCell>
                      </TableRow>

                      {expanded && (
                        <TableRow className="bg-muted/20">
                          <TableCell />
                          <TableCell colSpan={isPayment || isSeal ? 7 : 6} className="text-sm">
                            <div className="space-y-3 py-2">
                              <div className="grid gap-1 text-xs sm:grid-cols-3">
                                <p>
                                  <span className="text-muted-foreground">当前审批人：</span>
                                  {parseApprovers(a.current_approver)}
                                </p>
                                <p>
                                  <span className="text-muted-foreground">提交时间：</span>
                                  {formatTime(a.created_at)}
                                </p>
                                {isPurchase && (
                                  <p>
                                    <span className="text-muted-foreground">费用明细数：</span>
                                    {expenseItems.length} 项
                                  </p>
                                )}
                                {isExpense && (
                                  <p>
                                    <span className="text-muted-foreground">费用明细数：</span>
                                    {expenseDetailItems.length} 项
                                  </p>
                                )}
                                {!isPurchase && !isProject && homeDetail.date_interval != null && (
                                  <p>
                                    <span className="text-muted-foreground">时长：</span>
                                    {homeDetail.date_interval} 天
                                  </p>
                                )}
                              </div>

                              {/* 采购明细 */}
                              {isPurchase && expenseItems.length > 0 && (
                                <table className="w-full text-xs">
                                  <thead>
                                    <tr className="text-left text-muted-foreground">
                                      <th className="pb-1 font-medium">名称</th>
                                      <th className="pb-1 font-medium">规格</th>
                                      <th className="pb-1 text-right font-medium">数量</th>
                                      <th className="pb-1 text-right font-medium">金额</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {expenseItems.map((item, i) => (
                                      <tr key={i} className="border-t border-muted">
                                        <td className="py-1.5">{item.item_name || "-"}</td>
                                        <td className="py-1.5 text-muted-foreground">{item.spec || "-"}</td>
                                        <td className="py-1.5 text-right">{item.quantity ?? "-"}</td>
                                        <td className="py-1.5 text-right font-mono">
                                          {item.amount != null ? `¥${item.amount.toLocaleString()}` : "-"}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              )}

                              {/* 报销明细 */}
                              {isExpense && expenseDetailItems.length > 0 && (
                                <table className="w-full text-xs">
                                  <thead>
                                    <tr className="text-left text-muted-foreground">
                                      <th className="pb-1 font-medium">内容</th>
                                      <th className="pb-1 font-medium">日期</th>
                                      <th className="pb-1 text-right font-medium">金额</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {expenseDetailItems.map((item, i) => (
                                      <tr key={i} className="border-t border-muted">
                                        <td className="py-1.5">{item.item_name || "-"}</td>
                                        <td className="py-1.5 text-muted-foreground">{fmtDate(item.date)}</td>
                                        <td className="py-1.5 text-right font-mono">
                                          {item.amount != null ? `¥${item.amount.toLocaleString()}` : "-"}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              )}

                              {/* 居家办公明细 */}
                              {!isPurchase && !isLeave && !isProject && (
                                <div className="grid gap-1 text-xs sm:grid-cols-2">
                                  {homeDetail.contact_names && homeDetail.contact_names.length > 0 && (
                                    <p>
                                      <span className="text-muted-foreground">联系人：</span>
                                      {homeDetail.contact_names.join("、")}
                                    </p>
                                  )}
                                  {homeDetail.phone && (
                                    <p>
                                      <span className="text-muted-foreground">联系方式：</span>
                                      {homeDetail.phone}
                                    </p>
                                  )}
                                  {homeDetail.date_end && (
                                    <p>
                                      <span className="text-muted-foreground">结束日期：</span>
                                      {fmtDate(homeDetail.date_end)}
                                    </p>
                                  )}
                                </div>
                              )}

                              {isProject && (
                                <div className="space-y-3 rounded-md border bg-background p-3 text-xs">
                                  <div className="grid gap-1 sm:grid-cols-2">
                                    <p>
                                      <span className="text-muted-foreground">项目：</span>
                                      {projectDetail.project_name || "-"}
                                    </p>
                                    <p>
                                      <span className="text-muted-foreground">阶段：</span>
                                      {[projectDetail.phase_code, projectDetail.phase_name].filter(Boolean).join(" ") || "-"}
                                    </p>
                                    {projectDetail.description ? (
                                      <p className="sm:col-span-2">
                                        <span className="text-muted-foreground">提交说明：</span>
                                        {projectDetail.description}
                                      </p>
                                    ) : null}
                                    {projectDetail.approver_name ? (
                                      <p>
                                        <span className="text-muted-foreground">审批人：</span>
                                        {projectDetail.approver_name}
                                      </p>
                                    ) : null}
                                    {projectDetail.reviewed_at ? (
                                      <p>
                                        <span className="text-muted-foreground">审批时间：</span>
                                        {formatTime(projectDetail.reviewed_at)}
                                      </p>
                                    ) : null}
                                    {projectDetail.reject_reason ? (
                                      <p className="sm:col-span-2 text-destructive">
                                        <span>打回原因：</span>
                                        {projectDetail.reject_reason}
                                      </p>
                                    ) : null}
                                  </div>

                                  {projectDetail.attachments && projectDetail.attachments.length > 0 ? (
                                    <div className="space-y-2">
                                      {projectDetail.attachments.map((attachment) => (
                                        <div
                                          key={attachment.id}
                                          className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2"
                                        >
                                          <div className="min-w-0">
                                            <p className="break-words font-medium">
                                              {attachment.fileName}
                                              {attachment.fileSize ? ` (${formatFileSize(attachment.fileSize)})` : ""}
                                            </p>
                                            <p className="text-muted-foreground">
                                              上传人：{attachment.uploadedBy?.name ?? "-"}
                                              {" · "}
                                              上传时间：{formatAttachmentTime(attachment.uploadedAt)}
                                            </p>
                                          </div>
                                          <a
                                            href={attachment.downloadUrl ?? attachment.fileUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="text-primary underline-offset-4 hover:underline"
                                          >
                                            下载/查看
                                          </a>
                                        </div>
                                      ))}
                                    </div>
                                  ) : null}

                                  {a.status === "PENDING" ? (
                                    <div
                                      className="space-y-2"
                                      onClick={(event) => event.stopPropagation()}
                                    >
                                      <Textarea
                                        value={rejectReasons[String(a.id)] ?? ""}
                                        onChange={(event) =>
                                          setRejectReasons((current) => ({
                                            ...current,
                                            [String(a.id)]: event.target.value,
                                          }))
                                        }
                                        rows={2}
                                        placeholder="打回时填写原因"
                                      />
                                      <div className="flex justify-end gap-2">
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="sm"
                                          disabled={reviewingId === String(a.id)}
                                          onClick={() => reviewProjectApproval(a, "REJECTED")}
                                        >
                                          打回
                                        </Button>
                                        <Button
                                          type="button"
                                          size="sm"
                                          disabled={reviewingId === String(a.id)}
                                          onClick={() => reviewProjectApproval(a, "APPROVED")}
                                        >
                                          通过
                                        </Button>
                                      </div>
                                    </div>
                                  ) : null}
                                </div>
                              )}

                              {/* 请假明细 */}
                              {isLeave && (
                                <div className="grid gap-1 text-xs sm:grid-cols-2">
                                  {leaveDetail.reason && (
                                    <p className="sm:col-span-2">
                                      <span className="text-muted-foreground">请假原因：</span>
                                      {leaveDetail.reason}
                                    </p>
                                  )}
                                  {leaveDetail.date_interval && (
                                    <p>
                                      <span className="text-muted-foreground">时长：</span>
                                      {leaveDetail.date_interval}{leaveDetail.unit || ""}
                                    </p>
                                  )}
                                </div>
                              )}

                              {(isLeave || isOvertime) && (
                                <div className="rounded-md border bg-background p-3 text-xs">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-medium">业务联动状态</span>
                                    <Badge variant={a.businessProcess?.processStatus === "FAILED" ? "destructive" : "secondary"}>
                                      {a.businessProcess ? PROCESS_STATUS_LABELS[a.businessProcess.processStatus] : "未登记"}
                                    </Badge>
                                    {a.businessProcess?.linkedLeaveRecordId && <span>已生成假勤记录</span>}
                                    {a.businessProcess?.linkedReportItemId && <span>已生成日报锁定明细</span>}
                                    {a.businessProcess?.linkedBalanceLedgerId && <span>已生成调休流水</span>}
                                    {(!a.businessProcess || a.businessProcess.processStatus === "FAILED") && (
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="h-7"
                                        onClick={(event) => {
                                          event.stopPropagation();
                                          retryBusinessProcess(a);
                                        }}
                                      >
                                        重试
                                      </Button>
                                    )}
                                  </div>
                                  {a.businessProcess?.processError && (
                                    <p className="mt-2 text-destructive">{a.businessProcess.processError}</p>
                                  )}
                                </div>
                              )}

                              {/* 开票明细 */}
                              {isInvoice && (
                                <>
                                  <div className="grid gap-1 text-xs sm:grid-cols-3">
                                    {invoiceDetail.payment_date && (
                                      <p>
                                        <span className="text-muted-foreground">付款日期：</span>
                                        {fmtDate(invoiceDetail.payment_date)}
                                      </p>
                                    )}
                                    {invoiceDetail.customer_type && (
                                      <p>
                                        <span className="text-muted-foreground">客户类型：</span>
                                        {invoiceDetail.customer_type}
                                      </p>
                                    )}
                                    {invoiceTotal > 0 && (
                                      <p>
                                        <span className="text-muted-foreground">开票合计：</span>
                                        ¥{invoiceTotal.toLocaleString()}
                                      </p>
                                    )}
                                  </div>
                                  {invoiceItems.length > 0 && (
                                    <table className="w-full text-xs">
                                      <thead>
                                        <tr className="text-left text-muted-foreground">
                                          <th className="pb-1 font-medium">对方公司</th>
                                          <th className="pb-1 font-medium">税号</th>
                                          <th className="pb-1 text-right font-medium">金额</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {invoiceItems.map((item, i) => (
                                          <tr key={i} className="border-t border-muted">
                                            <td className="py-1.5">{item.company_name || "-"}</td>
                                            <td className="py-1.5 text-muted-foreground font-mono text-[10px]">
                                              {item.tax_id || "-"}
                                            </td>
                                            <td className="py-1.5 text-right font-mono">
                                              {item.amount != null ? `¥${item.amount.toLocaleString()}` : "-"}
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  )}
                                </>
                              )}

                              {/* 付款明细 */}
                              {isPayment && (
                                <div className="grid gap-1 text-xs sm:grid-cols-2">
                                  {paymentDetail.apply_date && (
                                    <p>
                                      <span className="text-muted-foreground">申请日期：</span>
                                      {fmtDate(paymentDetail.apply_date)}
                                    </p>
                                  )}
                                  {paymentDetail.due_date && (
                                    <p>
                                      <span className="text-muted-foreground">最晚付款日期：</span>
                                      {fmtDate(paymentDetail.due_date)}
                                    </p>
                                  )}
                                  {paymentDetail.account_name && (
                                    <p className="sm:col-span-2">
                                      <span className="text-muted-foreground">收款账户：</span>
                                      {paymentDetail.account_name}
                                      {paymentDetail.account_no && ` (${paymentDetail.account_no})`}
                                    </p>
                                  )}
                                  {paymentDetail.bank_name && (
                                    <p className="sm:col-span-2">
                                      <span className="text-muted-foreground">开户行：</span>
                                      {paymentDetail.bank_name}
                                    </p>
                                  )}
                                </div>
                              )}

                              {/* 用章用印明细 */}
                              {isSeal && (
                                <div className="grid gap-1 text-xs sm:grid-cols-2">
                                  {sealDetail.seal_date && (
                                    <p>
                                      <span className="text-muted-foreground">用章日期：</span>
                                      {fmtDate(sealDetail.seal_date)}
                                    </p>
                                  )}
                                  {sealDetail.seal_type && (
                                    <p>
                                      <span className="text-muted-foreground">印章类型：</span>
                                      {sealDetail.seal_type}
                                    </p>
                                  )}
                                  {sealDetail.file_name && (
                                    <p className="sm:col-span-2">
                                      <span className="text-muted-foreground">文件名称：</span>
                                      {sealDetail.file_name}
                                    </p>
                                  )}
                                  {sealDetail.file_count != null && (
                                    <p>
                                      <span className="text-muted-foreground">文件数量：</span>
                                      {sealDetail.file_count} 份
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  );
                })}
            </TableBody>
         </Table>
        </div>
        {/* 分页 */}
        {total > pageSize && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              共 {total} 条，第 {page} / {Math.ceil(total / pageSize)} 页
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => fetchApprovals(approvalType, page - 1)}
              >
                上一页
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= Math.ceil(total / pageSize)}
                onClick={() => fetchApprovals(approvalType, page + 1)}
              >
                下一页
              </Button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
