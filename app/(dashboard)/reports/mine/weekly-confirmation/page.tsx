"use client";

import { useCallback, useEffect, useState } from "react";
import { Calculator, CheckCircle, FileText } from "lucide-react";
import { toast } from "sonner";
import {
  acknowledgeWeeklyReview,
  getEmployeeWeeklySummary,
} from "@/lib/actions/hours-reviews";
import { getSalaryPreviewForWeek } from "@/lib/actions/salary-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

type WeeklySummary = NonNullable<Awaited<ReturnType<typeof getEmployeeWeeklySummary>>>;
type SalaryPreview = NonNullable<Awaited<ReturnType<typeof getSalaryPreviewForWeek>>["data"]>;

function formatHours(value?: number) {
  return (value ?? 0).toFixed(1);
}

function formatPercent(value?: number) {
  return `${value ?? 0}%`;
}

function formatRuleVersion(preview: SalaryPreview) {
  if (!preview.ruleEffectiveFrom) return "默认规则";
  return preview.ruleEffectiveTo
    ? `${preview.ruleEffectiveFrom} 至 ${preview.ruleEffectiveTo}`
    : `${preview.ruleEffectiveFrom} 起生效`;
}

function formatEmployeePayRule(preview: SalaryPreview) {
  const source = preview.employeePayRule.source === "DEFAULT" ? "默认规则" : "员工规则";
  return `${source} · ${preview.employeePayRule.payMode}`;
}

export default function WeeklyConfirmationPage() {
  const [summary, setSummary] = useState<WeeklySummary | null>(null);
  const [salaryPreview, setSalaryPreview] = useState<SalaryPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [isConfirming, setIsConfirming] = useState(false);

  const loadWeeklySummary = useCallback(async () => {
    setLoading(true);
    try {
      const summaryData = await getEmployeeWeeklySummary();
      setSummary(summaryData);

      if (!summaryData) {
        setSalaryPreview(null);
        return;
      }

      const salaryResult = await getSalaryPreviewForWeek(
        summaryData.userId,
        summaryData.weekStart,
      );

      if (salaryResult.success && salaryResult.data) {
        setSalaryPreview(salaryResult.data);
      } else {
        setSalaryPreview(null);
        toast.error(`获取计薪结果失败：${salaryResult.message}`);
      }
    } catch (error) {
      console.error("加载周报确认数据失败：", error);
      toast.error("加载周报确认数据失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWeeklySummary();
  }, [loadWeeklySummary]);

  const handleConfirm = async () => {
    if (!summary?.reviewId) {
      toast.error("暂无可确认的周报记录");
      return;
    }
    if (!salaryPreview) {
      toast.error("计薪结果未加载，无法确认");
      return;
    }

    setIsConfirming(true);
    try {
      const result = await acknowledgeWeeklyReview({ reviewId: summary.reviewId });
      toast[result.success ? "success" : "error"](result.message);
      if (result.success) {
        await loadWeeklySummary();
      }
    } finally {
      setIsConfirming(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary" />
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="p-6 text-center text-muted-foreground">
        <FileText className="mx-auto mb-4 h-12 w-12" />
        <p>暂无本周工作总结数据</p>
      </div>
    );
  }

  const confirmed = summary.status === "CONFIRMED";

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold">周报确认与计薪预览</h1>
        <p className="mt-1 text-muted-foreground">
          员工确认前请核对本周工时、假勤和计薪结果。
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardTitle>本周工时汇总</CardTitle>
              <CardDescription>
                {summary.weekStart} 至 {summary.weekEnd}
              </CardDescription>
            </div>
            <Badge variant={confirmed ? "default" : "secondary"}>
              {confirmed ? "已确认" : "待确认"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="rounded-lg bg-muted/30 p-4 text-center">
              <div className="text-2xl font-bold text-primary">
                {formatHours(summary.totalHours)}
              </div>
              <div className="text-sm text-muted-foreground">总工时</div>
            </div>
            <div className="rounded-lg bg-muted/30 p-4 text-center">
              <div className="text-2xl font-bold text-primary">
                {formatHours(summary.expectedHours)}
              </div>
              <div className="text-sm text-muted-foreground">应计工时</div>
            </div>
            <div className="rounded-lg bg-muted/30 p-4 text-center">
              <div className="text-2xl font-bold text-primary">
                {formatHours(summary.overtimeHours)}
              </div>
              <div className="text-sm text-muted-foreground">加班工时</div>
            </div>
            <div className="rounded-lg bg-muted/30 p-4 text-center">
              <div className="text-2xl font-bold text-primary">
                {formatHours(summary.standardWeeklyHours)}
              </div>
              <div className="text-sm text-muted-foreground">本周标准工时</div>
            </div>
            <div className="rounded-lg bg-muted/30 p-4 text-center">
              <div className="text-2xl font-bold text-primary">
                {summary.filledWorkdays}/{summary.totalWorkdays}
              </div>
              <div className="text-sm text-muted-foreground">填报天数</div>
            </div>
          </div>

          {summary.leaderNote ? (
            <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3">
              <div className="flex items-start">
                <FileText className="mr-2 mt-0.5 h-5 w-5 text-blue-500" />
                <div>
                  <h4 className="font-medium text-blue-800">负责人备注</h4>
                  <p className="mt-1 text-sm text-blue-700">{summary.leaderNote}</p>
                </div>
              </div>
            </div>
          ) : null}

          <div className="mt-4 rounded-lg border bg-muted/20 p-3 text-sm text-muted-foreground">
            周工时来源：{summary.standardWeeklyHoursSource}
            {summary.standardWeeklyHoursReason ? ` · ${summary.standardWeeklyHoursReason}` : ""}
            {summary.confirmationSource === "SYSTEM_AUTO" ? " · 系统自动确认" : ""}
          </div>
        </CardContent>
      </Card>

      {salaryPreview ? (
        <Card>
          <CardHeader>
            <div className="flex items-center">
              <Calculator className="mr-2 h-5 w-5 text-green-600" />
              <CardTitle>本周计薪结果</CardTitle>
            </div>
            <CardDescription>
              使用规则：{formatRuleVersion(salaryPreview)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <Metric label="本周项目工时" value={formatHours(salaryPreview.workHours)} />
              <Metric label="本周年假小时" value={formatHours(salaryPreview.annualLeaveHours)} />
              <Metric label="本周病假小时" value={formatHours(salaryPreview.sickLeaveHours)} />
              <Metric label="本周事假小时" value={formatHours(salaryPreview.personalLeaveHours)} />
              <Metric label="本周调休小时" value={formatHours(salaryPreview.compTimeHours)} />
              <Metric label="本周计薪小时" value={formatHours(salaryPreview.salaryHours)} />
              <Metric label="本周计薪天数" value={salaryPreview.salaryDays.toFixed(2)} />
              <Metric label="每日标准工时" value={formatHours(salaryPreview.standardDailyHours)} />
              <Metric label="本周标准工时" value={formatHours(salaryPreview.standardWeeklyHours)} />
            </div>

            <Separator className="my-4" />

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <h4 className="font-medium">计薪比例</h4>
                <div className="space-y-1 text-sm">
                  <RateRow label="项目工时" value={formatPercent(salaryPreview.workPayPercentage)} />
                  <RateRow label="年假" value={formatPercent(salaryPreview.annualLeavePayPercentage)} />
                  <RateRow label="病假" value={formatPercent(salaryPreview.sickLeavePayPercentage)} />
                  <RateRow label="事假" value={formatPercent(salaryPreview.personalLeavePayPercentage)} />
                  <RateRow label="调休" value={formatPercent(salaryPreview.compTimePayPercentage)} />
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-medium">规则与快照</h4>
                <div className="space-y-1 text-sm">
                  <RateRow label="规则版本/生效日期" value={formatRuleVersion(salaryPreview)} />
                  <RateRow label="员工计薪规则" value={formatEmployeePayRule(salaryPreview)} />
                  <RateRow
                    label="计算时间"
                    value={new Date(salaryPreview.calculatedAt).toLocaleString()}
                  />
                  <RateRow
                    label="年假余额不足不计薪"
                    value={`${formatHours(salaryPreview.nonPayableAnnualLeaveHours)} 小时`}
                  />
                  <RateRow
                    label="调休余额不足不计薪"
                    value={`${formatHours(salaryPreview.nonPayableCompTimeHours)} 小时`}
                  />
                </div>
              </div>
            </div>

            {salaryPreview.nonPayableLeaveReasons.length > 0 ? (
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <div className="font-medium">不计薪说明</div>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {salaryPreview.nonPayableLeaveReasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            计薪结果尚未加载，加载完成后才可确认。
          </CardContent>
        </Card>
      )}

      <div className="flex justify-end space-x-3">
        <Button variant="outline" disabled={isConfirming}>
          暂不确认
        </Button>
        <Button
          onClick={handleConfirm}
          disabled={isConfirming || !salaryPreview || confirmed}
        >
          <CheckCircle className="mr-2 h-4 w-4" />
          {confirmed ? "已确认" : "确认本周记录"}
        </Button>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted/30 p-3 text-center">
      <div className="text-lg font-semibold text-primary">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

function RateRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}
