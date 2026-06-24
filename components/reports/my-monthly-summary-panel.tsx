"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { ReviewStatus } from "@prisma/client";
import { toast } from "sonner";
import {
  acknowledgeMonthlySummary,
  type MonthlySummaryRow,
} from "@/lib/actions/hours-reviews";
import { ReviewStatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type MyMonthlySummaryPanelProps = {
  myMonthlySummaries: MonthlySummaryRow[];
};

export function MyMonthlySummaryPanel({ myMonthlySummaries }: MyMonthlySummaryPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  if (myMonthlySummaries.length === 0) {
    return null;
  }

  function handleAcknowledge(summaryId: string) {
    startTransition(async () => {
      const result = await acknowledgeMonthlySummary(summaryId);
      toast[result.success ? "success" : "error"](result.message);
      if (result.success) {
        router.refresh();
      }
    });
  }

  function formatAckAt(value: Date) {
    return new Date(value).toLocaleString("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return (
    <Card className="border-l-4 border-l-emerald-500">
      <CardHeader>
        <CardTitle className="text-base">月度总结</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {myMonthlySummaries.map((summary) => {
          const needsAck =
            summary.status === ReviewStatus.PENDING && summary.employeeAckAt === null;

          return (
            <div key={summary.id} className="rounded-lg border bg-muted/20 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">{summary.month}</p>
                <ReviewStatusBadge status={summary.status} />
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                总工时 {summary.totalHours}h · 加班 {summary.overtimeHours}h · 工作日{" "}
                {summary.workDays} 天
              </p>
              {summary.leaderNote ? (
                <p className="mt-2 text-sm">负责人备注：{summary.leaderNote}</p>
              ) : null}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {needsAck ? (
                  <Button
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleAcknowledge(summary.id)}
                  >
                    {isPending ? "确认中..." : "确认月度总结"}
                  </Button>
                ) : summary.employeeAckAt ? (
                  <p className="text-xs text-muted-foreground">
                    已确认：{formatAckAt(summary.employeeAckAt)}
                  </p>
                ) : null}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
