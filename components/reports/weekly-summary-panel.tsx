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
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border bg-muted/20 p-3">
            <p className="text-xs text-muted-foreground">实际工时</p>
            <p className="text-2xl font-semibold">{summary.totalHours}h</p>
          </div>
          <div className="rounded-lg border bg-muted/20 p-3">
            <p className="text-xs text-muted-foreground">预期工时</p>
            <p className="text-2xl font-semibold">{summary.expectedHours}h</p>
          </div>
          <div
            className={`rounded-lg border p-3 ${
              summary.overtimeHours > 0
                ? "border-l-4 border-l-amber-500 bg-amber-50 dark:bg-amber-950/20"
                : "bg-muted/20"
            }`}
          >
            <p className="text-xs text-muted-foreground">加班认定</p>
            <p className="text-2xl font-semibold">{summary.overtimeHours}h</p>
          </div>
        </div>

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
