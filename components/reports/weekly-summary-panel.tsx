"use client";

import { useState, useTransition } from "react";
import { WorkScheduleType } from "@prisma/client";
import { toast } from "sonner";
import {
  acknowledgeWeeklyReview,
  type EmployeeWeeklySummary,
} from "@/lib/actions/hours-reviews";
import { WORK_SCHEDULE_LABELS } from "@/lib/config";
import { ReviewStatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

type WeeklySummaryPanelProps = {
  summary: EmployeeWeeklySummary | null;
};

export function WeeklySummaryPanel({ summary }: WeeklySummaryPanelProps) {
  const [employeeNote, setEmployeeNote] = useState("");
  const [isPending, startTransition] = useTransition();

  if (!summary) return null;

  const isFlexible = summary.workScheduleType === WorkScheduleType.FLEXIBLE;
  const needsAck =
    isFlexible &&
    summary.reviewId &&
    summary.status === "PENDING";

  return (
    <Card className="border-l-4 border-l-primary">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">本周工时汇总</CardTitle>
          {summary.status ? <ReviewStatusBadge status={summary.status} /> : null}
        </div>
        <p className="text-sm text-muted-foreground">
          {summary.weekStart} ~ {summary.weekEnd} · {WORK_SCHEDULE_LABELS[summary.workScheduleType]}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border bg-muted/20 p-3">
            <p className="text-xs text-muted-foreground">实际工时</p>
            <p className="text-2xl font-semibold">{summary.totalHours.toFixed(1)}h</p>
          </div>
          <div className="rounded-lg border bg-muted/20 p-3">
            <p className="text-xs text-muted-foreground">预期工时</p>
            <p className="text-2xl font-semibold">{summary.expectedHours.toFixed(1)}h</p>
          </div>
          <div
            className={`rounded-lg border p-3 ${
              summary.overtimeHours > 0
                ? "border-l-4 border-l-amber-500 bg-amber-50 dark:bg-amber-950/20"
                : "bg-muted/20"
            }`}
          >
            <p className="text-xs text-muted-foreground">加班认定</p>
            <p className="text-2xl font-semibold">{summary.overtimeHours.toFixed(1)}h</p>
          </div>
          <div className="rounded-lg border bg-muted/20 p-3">
            <p className="text-xs text-muted-foreground">出勤天数</p>
            <p className="text-2xl font-semibold">{summary.filledWorkdays}/{summary.totalWorkdays}</p>
          </div>
        </div>

        {/* 薪资统计部分 - 仅在有薪资数据时显示 */}
        {summary.salaryHours !== undefined && summary.salaryDays !== undefined && (
          <div className="mt-4">
            <h3 className="font-medium mb-3">薪资统计</h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border bg-blue-50/50 p-3">
                <p className="text-xs text-blue-600">计薪小时</p>
                <p className="text-2xl font-semibold text-blue-700">{summary.salaryHours.toFixed(1)}h</p>
              </div>
              <div className="rounded-lg border bg-green-50/50 p-3">
                <p className="text-xs text-green-600">计薪天数</p>
                <p className="text-2xl font-semibold text-green-700">{summary.salaryDays.toFixed(1)}天</p>
              </div>
              <div className="rounded-lg border bg-purple-50/50 p-3">
                <p className="text-xs text-purple-600">项目工时</p>
                <p className="text-2xl font-semibold text-purple-700">{summary.workHours?.toFixed(1) || 0}h</p>
              </div>
              <div className="rounded-lg border bg-orange-50/50 p-3">
                <p className="text-xs text-orange-600">年假时长</p>
                <p className="text-2xl font-semibold text-orange-700">{summary.annualLeaveHours?.toFixed(1) || 0}h</p>
              </div>
            </div>

            {/* 更详细的薪资构成（折叠显示） */}
            {(summary.sickLeaveHours !== undefined && summary.sickLeaveHours > 0) ||
             (summary.personalLeaveHours !== undefined && summary.personalLeaveHours > 0) ||
             (summary.compTimeHours !== undefined && summary.compTimeHours > 0) ? (
              <details className="mt-4">
                <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground">
                  详细构成（点击展开）
                </summary>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 mt-3">
                  {summary.sickLeaveHours !== undefined && summary.sickLeaveHours > 0 && (
                    <div className="rounded-lg border bg-red-50/50 p-3">
                      <p className="text-xs text-red-600">病假时长</p>
                      <p className="text-lg font-medium text-red-700">{summary.sickLeaveHours.toFixed(1)}h</p>
                    </div>
                  )}
                  {summary.personalLeaveHours !== undefined && summary.personalLeaveHours > 0 && (
                    <div className="rounded-lg border bg-yellow-50/50 p-3">
                      <p className="text-xs text-yellow-600">事假时长</p>
                      <p className="text-lg font-medium text-yellow-700">{summary.personalLeaveHours.toFixed(1)}h</p>
                    </div>
                  )}
                  {summary.compTimeHours !== undefined && summary.compTimeHours > 0 && (
                    <div className="rounded-lg border bg-indigo-50/50 p-3">
                      <p className="text-xs text-indigo-600">调休假时长</p>
                      <p className="text-lg font-medium text-indigo-700">{summary.compTimeHours.toFixed(1)}h</p>
                    </div>
                  )}
                </div>
              </details>
            ) : null}
          </div>
        )}

        <p className="text-sm text-muted-foreground">
          填报进度：{summary.filledWorkdays}/{summary.totalWorkdays} 个工作日
        </p>

        {summary.leaderNote ? (
          <div className="rounded-lg border border-l-4 border-l-emerald-500 bg-emerald-50/50 p-3 text-sm dark:bg-emerald-950/20">
            <p className="font-medium">负责人备注</p>
            <p className="mt-1 text-muted-foreground">{summary.leaderNote}</p>
          </div>
        ) : null}

        {needsAck ? (
          <div className="space-y-2 rounded-lg border border-l-4 border-l-amber-500 bg-amber-50/40 p-3 dark:bg-amber-950/20">
            <p className="text-sm font-medium">请确认本周加班认定</p>
            <Textarea
              value={employeeNote}
              onChange={(e) => setEmployeeNote(e.target.value)}
              placeholder="如有异议请说明（可选）"
              rows={2}
            />
            <Button
              disabled={isPending}
              onClick={() => {
                if (!summary.reviewId) return;
                startTransition(async () => {
                  const result = await acknowledgeWeeklyReview({
                    reviewId: summary.reviewId!,
                    employeeNote: employeeNote || undefined,
                  });
                  toast[result.success ? "success" : "error"](result.message);
                });
              }}
            >
              {isPending ? "提交中..." : "确认知晓"}
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
