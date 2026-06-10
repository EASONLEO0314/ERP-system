"use client";

import { Fragment, useState, useTransition } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import {
  deleteReport,
  getMonthlyReportSummary,
  updateReport,
  type MonthlyReportDay,
} from "@/lib/actions/reports";
import { formatDate } from "@/lib/dates";
import { isLateSubmission } from "@/lib/report-dates";
import { mapDbItemToInput, validateReportItemsClient } from "@/lib/report-validation";
import { MonthlyReportView } from "@/components/reports/monthly-report-view";
import {
  ReportItemsEditor,
  draftsToInputs,
  inputsToDrafts,
  type ProjectOption,
  type ReportItemDraft,
  type WorkStatusOption,
} from "@/components/reports/report-items-editor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type DailyReportRow = {
  id: string;
  reportDate: Date;
  submittedAt: Date;
  filledBy: { id: string; name: string } | null;
  items: Array<{
    id: string;
    projectId: string;
    workStatusId: string;
    hours: number;
    content: string;
    workStatus: { id: string; name: string; countHours: boolean };
    project: {
      id: string;
      name: string;
      code: string | null;
      leader: { name: string };
    };
  }>;
};

type FormConfig = {
  minDate: string;
  maxDate: string;
  dateLocked: boolean;
};

type MonthlySummary = {
  year: number;
  month: number;
  days: MonthlyReportDay[];
  filledCount: number;
  totalHours: number;
};

type MyReportsListProps = {
  reports: DailyReportRow[];
  projects: ProjectOption[];
  workStatuses: WorkStatusOption[];
  formConfig: FormConfig;
  userName: string;
  departmentName: string | null;
  monthlySummary: MonthlySummary;
};

export function MyReportsList({
  reports,
  projects,
  workStatuses,
  formConfig,
  userName,
  departmentName,
  monthlySummary: initialMonthlySummary,
}: MyReportsListProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<DailyReportRow | null>(null);
  const [date, setDate] = useState("");
  const [items, setItems] = useState<ReportItemDraft[]>([]);
  const [monthlySummary, setMonthlySummary] = useState(initialMonthlySummary);
  const [isPending, startTransition] = useTransition();
  const [isLoadingMonth, startLoadingMonth] = useTransition();

  function toggleExpand(id: string) {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function openEdit(report: DailyReportRow) {
    setEditing(report);
    setDate(formatDate(report.reportDate));
    setItems(
      inputsToDrafts(
        report.items.map((item) => mapDbItemToInput(item)),
        projects,
        workStatuses,
      ),
    );
  }

  function handleUpdate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;

    const payload = {
      id: editing.id,
      date,
      items: draftsToInputs(items),
    };

    const clientError = validateReportItemsClient(payload.items, workStatuses);
    if (clientError) {
      toast.error(clientError);
      return;
    }

    startTransition(async () => {
      const result = await updateReport(payload);
      toast[result.success ? "success" : "error"](result.message);
      if (result.success) {
        setEditing(null);
      }
    });
  }

  function handleDelete(id: string) {
    if (!window.confirm("确定删除该日期的整份日报吗？")) return;

    startTransition(async () => {
      const result = await deleteReport(id);
      toast[result.success ? "success" : "error"](result.message);
    });
  }

  function getTotalHours(report: DailyReportRow) {
    return report.items.reduce((sum, item) => sum + item.hours, 0);
  }

  function handleMonthChange(year: number, month: number) {
    startLoadingMonth(async () => {
      const summary = await getMonthlyReportSummary(year, month);
      setMonthlySummary(summary);
    });
  }

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <MonthlyReportView
        initialYear={monthlySummary.year}
        initialMonth={monthlySummary.month}
        days={monthlySummary.days}
        filledCount={monthlySummary.filledCount}
        totalHours={monthlySummary.totalHours}
        onMonthChange={handleMonthChange}
        loading={isLoadingMonth}
      />

      <div className="overflow-x-auto rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10" />
              <TableHead>日期</TableHead>
              <TableHead>明细数</TableHead>
              <TableHead>合计工时</TableHead>
              <TableHead>提交时间</TableHead>
              <TableHead>填报人</TableHead>
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reports.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  暂无日报记录
                </TableCell>
              </TableRow>
            ) : (
              reports.map((report) => {
                const expanded = expandedIds.has(report.id);
                const totalHours = getTotalHours(report);
                const late = isLateSubmission(report.reportDate, report.submittedAt);

                return (
                  <Fragment key={report.id}>
                    <TableRow>
                      <TableCell>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0"
                          onClick={() => toggleExpand(report.id)}
                        >
                          {expanded ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </Button>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {formatDate(report.reportDate)}
                          {late ? (
                            <Badge variant="outline" className="text-amber-600">
                              迟交
                            </Badge>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell>{report.items.length} 条</TableCell>
                      <TableCell>{totalHours} 小时</TableCell>
                      <TableCell>{formatDate(report.submittedAt)}</TableCell>
                      <TableCell>{report.filledBy?.name ?? userName}</TableCell>
                      <TableCell className="space-x-2 text-right">
                        <Button size="sm" variant="outline" onClick={() => openEdit(report)}>
                          编辑
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDelete(report.id)}
                          disabled={isPending}
                        >
                          删除
                        </Button>
                      </TableCell>
                    </TableRow>
                    {expanded
                      ? report.items.map((item) => (
                          <TableRow key={item.id} className="bg-muted/20">
                            <TableCell />
                            <TableCell colSpan={6} className="text-sm">
                              <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
                                <p>
                                  <span className="text-muted-foreground">人员：</span>
                                  {userName}
                                </p>
                                <p>
                                  <span className="text-muted-foreground">部门：</span>
                                  {departmentName ?? "未设置"}
                                </p>
                                <p>
                                  <span className="text-muted-foreground">工作状态：</span>
                                  {item.workStatus.name}
                                </p>
                                <p>
                                  <span className="text-muted-foreground">项目：</span>
                                  {item.project.name}
                                  {item.project.code ? `（${item.project.code}）` : ""}
                                </p>
                                <p>
                                  <span className="text-muted-foreground">项目负责人：</span>
                                  {item.project.leader.name}
                                </p>
                                <p>
                                  <span className="text-muted-foreground">工时：</span>
                                  {item.hours} 小时
                                </p>
                                <p className="sm:col-span-2 lg:col-span-3">
                                  <span className="text-muted-foreground">工作内容：</span>
                                  <span className="whitespace-pre-wrap">{item.content}</span>
                                </p>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      : null}
                  </Fragment>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>编辑日报</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-date">日期</Label>
              <Input
                id="edit-date"
                type="date"
                value={date}
                min={formConfig.minDate}
                max={formConfig.maxDate}
                readOnly={formConfig.dateLocked}
                onChange={(event) => setDate(event.target.value)}
                required
              />
            </div>

            <ReportItemsEditor
              items={items}
              projects={projects}
              workStatuses={workStatuses}
              userName={userName}
              departmentName={departmentName}
              disabled={isPending}
              onChange={setItems}
            />

            <Button type="submit" disabled={isPending}>
              {isPending ? "保存中..." : "保存修改"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
