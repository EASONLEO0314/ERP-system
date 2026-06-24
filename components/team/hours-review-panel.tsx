"use client";

import { useState, useTransition } from "react";
import { ReviewStatus, WeeklyWorkHourOverrideScope } from "@prisma/client";
import { toast } from "sonner";
import {
  getMonthlySummaries,
  getWeeklyReviews,
  getWeeklyWorkHourOverrides,
  upsertWeeklyWorkHourOverride,
  updateMonthlySummary,
  updateWeeklyReview,
  type MonthlySummaryRow,
  type WeeklyWorkHourOverrideRow,
  type WeeklyReviewRow,
} from "@/lib/actions/hours-reviews";
import { WORK_SCHEDULE_LABELS } from "@/lib/config";
import { ReviewStatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

type HoursReviewPanelProps = {
  initialWeeklyReviews: WeeklyReviewRow[];
  initialMonthlySummaries: MonthlySummaryRow[];
  initialWeeklyHourOverrides: WeeklyWorkHourOverrideRow[];
  canManageWeeklyHours: boolean;
  defaultWeekStart: string;
  defaultMonth: string;
};

export function HoursReviewPanel({
  initialWeeklyReviews,
  initialMonthlySummaries,
  initialWeeklyHourOverrides,
  canManageWeeklyHours,
  defaultWeekStart,
  defaultMonth,
}: HoursReviewPanelProps) {
  const [weekStart, setWeekStart] = useState(defaultWeekStart);
  const [month, setMonth] = useState(defaultMonth);
  const [weeklyReviews, setWeeklyReviews] = useState(initialWeeklyReviews);
  const [monthlySummaries, setMonthlySummaries] = useState(initialMonthlySummaries);
  const [weeklyHourOverrides, setWeeklyHourOverrides] = useState(initialWeeklyHourOverrides);
  const [overrideScope, setOverrideScope] = useState<WeeklyWorkHourOverrideScope>(
    WeeklyWorkHourOverrideScope.GLOBAL,
  );
  const [overrideUserId, setOverrideUserId] = useState("");
  const [standardWeeklyHours, setStandardWeeklyHours] = useState("40");
  const [overrideReason, setOverrideReason] = useState("");
  const [applyToConfirmed, setApplyToConfirmed] = useState(false);
  const [leaderNotes, setLeaderNotes] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  function reloadWeekly() {
    startTransition(async () => {
      const rows = await getWeeklyReviews(weekStart);
      setWeeklyReviews(rows);
      if (canManageWeeklyHours) {
        setWeeklyHourOverrides(await getWeeklyWorkHourOverrides(weekStart));
      }
    });
  }

  function handleSaveWeeklyHoursOverride() {
    startTransition(async () => {
      const result = await upsertWeeklyWorkHourOverride({
        scope: overrideScope,
        userId: overrideScope === WeeklyWorkHourOverrideScope.USER ? overrideUserId : null,
        weekStart,
        standardWeeklyHours: Number(standardWeeklyHours),
        reason: overrideReason,
        applyToConfirmed,
      });
      toast[result.success ? "success" : "error"](result.message);
      if (result.success) {
        setOverrideReason("");
        reloadWeekly();
      }
    });
  }

  function reloadMonthly() {
    startTransition(async () => {
      const rows = await getMonthlySummaries(month);
      setMonthlySummaries(rows);
    });
  }

  function handleWeeklyAction(reviewId: string, status: ReviewStatus) {
    startTransition(async () => {
      const result = await updateWeeklyReview({
        reviewId,
        status,
        leaderNote: leaderNotes[reviewId],
      });
      toast[result.success ? "success" : "error"](result.message);
      if (result.success) reloadWeekly();
    });
  }

  function handleMonthlyAction(summaryId: string, status: ReviewStatus) {
    startTransition(async () => {
      const result = await updateMonthlySummary({
        summaryId,
        status,
        leaderNote: leaderNotes[summaryId],
      });
      toast[result.success ? "success" : "error"](result.message);
      if (result.success) reloadMonthly();
    });
  }

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <Tabs defaultValue="weekly">
        <TabsList>
          <TabsTrigger value="weekly">周确认</TabsTrigger>
          <TabsTrigger value="monthly">月总结</TabsTrigger>
        </TabsList>

        <TabsContent value="weekly" className="space-y-4">
          <Card className="border-l-4 border-l-primary">
            <CardHeader>
              <CardTitle className="text-base">本周工时确认</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-2">
                  <Label htmlFor="weekStart">周起始（周一）</Label>
                  <Input
                    id="weekStart"
                    type="date"
                    value={weekStart}
                    onChange={(e) => setWeekStart(e.target.value)}
                  />
                </div>
                <Button variant="outline" onClick={reloadWeekly} disabled={isPending}>
                  刷新
                </Button>
              </div>

              {canManageWeeklyHours ? (
                <div className="space-y-3 rounded-lg border bg-muted/20 p-4">
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="space-y-2">
                      <Label>周标准工时调整</Label>
                      <select
                        className="h-10 rounded-md border bg-background px-3 text-sm"
                        value={overrideScope}
                        onChange={(event) =>
                          setOverrideScope(event.target.value as WeeklyWorkHourOverrideScope)
                        }
                      >
                        <option value={WeeklyWorkHourOverrideScope.GLOBAL}>全部员工</option>
                        <option value={WeeklyWorkHourOverrideScope.USER}>指定员工</option>
                      </select>
                    </div>
                    {overrideScope === WeeklyWorkHourOverrideScope.USER ? (
                      <div className="space-y-2">
                        <Label>员工</Label>
                        <select
                          className="h-10 rounded-md border bg-background px-3 text-sm"
                          value={overrideUserId}
                          onChange={(event) => setOverrideUserId(event.target.value)}
                        >
                          <option value="">选择员工</option>
                          {weeklyReviews.map((review) => (
                            <option key={review.userId} value={review.userId}>
                              {review.userName}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : null}
                    <div className="space-y-2">
                      <Label>标准周工时</Label>
                      <Input
                        type="number"
                        min="1"
                        max="168"
                        step="0.5"
                        value={standardWeeklyHours}
                        onChange={(event) => setStandardWeeklyHours(event.target.value)}
                      />
                    </div>
                    <div className="min-w-[240px] flex-1 space-y-2">
                      <Label>调整原因</Label>
                      <Input
                        value={overrideReason}
                        onChange={(event) => setOverrideReason(event.target.value)}
                        placeholder="例如：调休、节假日、特殊排班"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={applyToConfirmed}
                        onChange={(event) => setApplyToConfirmed(event.target.checked)}
                      />
                      同步重算已确认周报
                    </label>
                    <Button onClick={handleSaveWeeklyHoursOverride} disabled={isPending}>
                      保存调整
                    </Button>
                  </div>
                  {weeklyHourOverrides.length > 0 ? (
                    <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                      {weeklyHourOverrides.map((override) => (
                        <span key={override.id} className="rounded border bg-background px-2 py-1">
                          {override.scope === WeeklyWorkHourOverrideScope.GLOBAL
                            ? "全部员工"
                            : override.userName ?? "指定员工"}
                          ：{override.standardWeeklyHours}h · {override.reason}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>成员</TableHead>
                    <TableHead>制度</TableHead>
                    <TableHead>实际</TableHead>
                    <TableHead>预期</TableHead>
                    <TableHead>加班</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead>操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {weeklyReviews.map((review) => (
                    <TableRow key={review.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{review.userName}</p>
                          <p className="text-xs text-muted-foreground">
                            {review.departmentName ?? "未分配部门"}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>{WORK_SCHEDULE_LABELS[review.workScheduleType]}</TableCell>
                      <TableCell>{review.totalHours}h</TableCell>
                      <TableCell>{review.expectedHours}h</TableCell>
                      <TableCell>{review.overtimeHours}h</TableCell>
                      <TableCell>
                        <ReviewStatusBadge status={review.status} />
                      </TableCell>
                      <TableCell className="min-w-[220px] space-y-2">
                        <Textarea
                          rows={2}
                          placeholder="备注"
                          value={leaderNotes[review.id] ?? review.leaderNote ?? ""}
                          onChange={(e) =>
                            setLeaderNotes((current) => ({
                              ...current,
                              [review.id]: e.target.value,
                            }))
                          }
                        />
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleWeeklyAction(review.id, ReviewStatus.CONFIRMED)}
                          >
                            确认
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={() => handleWeeklyAction(review.id, ReviewStatus.APPROVED)}
                          >
                            审批通过
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="monthly" className="space-y-4">
          <Card className="border-l-4 border-l-emerald-500">
            <CardHeader>
              <CardTitle className="text-base">月度总结确认</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-2">
                  <Label htmlFor="month">月份</Label>
                  <Input
                    id="month"
                    type="month"
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                  />
                </div>
                <Button variant="outline" onClick={reloadMonthly} disabled={isPending}>
                  刷新
                </Button>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>成员</TableHead>
                    <TableHead>总工时</TableHead>
                    <TableHead>加班</TableHead>
                    <TableHead>工作日</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead>操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {monthlySummaries.map((summary) => (
                    <TableRow key={summary.id}>
                      <TableCell>{summary.userName}</TableCell>
                      <TableCell>{summary.totalHours}h</TableCell>
                      <TableCell>{summary.overtimeHours}h</TableCell>
                      <TableCell>{summary.workDays}</TableCell>
                      <TableCell>
                        <ReviewStatusBadge status={summary.status} />
                      </TableCell>
                      <TableCell className="min-w-[220px] space-y-2">
                        <Textarea
                          rows={2}
                          placeholder="月总结备注"
                          value={leaderNotes[summary.id] ?? summary.leaderNote ?? ""}
                          onChange={(e) =>
                            setLeaderNotes((current) => ({
                              ...current,
                              [summary.id]: e.target.value,
                            }))
                          }
                        />
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            disabled={isPending}
                            onClick={() =>
                              handleMonthlyAction(summary.id, ReviewStatus.CONFIRMED)
                            }
                          >
                            确认
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={() =>
                              handleMonthlyAction(summary.id, ReviewStatus.APPROVED)
                            }
                          >
                            审批通过
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
