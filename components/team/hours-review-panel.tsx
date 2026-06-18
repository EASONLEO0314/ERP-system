"use client";

import { useState, useTransition } from "react";
import { ReviewStatus } from "@prisma/client";
import { toast } from "sonner";
import {
  getMonthlySummaries,
  getWeeklyReviews,
  updateMonthlySummary,
  updateWeeklyReview,
  type MonthlySummaryRow,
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
  defaultWeekStart: string;
  defaultMonth: string;
};

export function HoursReviewPanel({
  initialWeeklyReviews,
  initialMonthlySummaries,
  defaultWeekStart,
  defaultMonth,
}: HoursReviewPanelProps) {
  const [weekStart, setWeekStart] = useState(defaultWeekStart);
  const [month, setMonth] = useState(defaultMonth);
  const [weeklyReviews, setWeeklyReviews] = useState(initialWeeklyReviews);
  const [monthlySummaries, setMonthlySummaries] = useState(initialMonthlySummaries);
  const [leaderNotes, setLeaderNotes] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  function reloadWeekly() {
    startTransition(async () => {
      const rows = await getWeeklyReviews(weekStart);
      setWeeklyReviews(rows);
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
