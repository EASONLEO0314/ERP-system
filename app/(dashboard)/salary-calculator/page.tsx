"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { format } from "date-fns";
import { Calculator } from "lucide-react";
import { toast } from "sonner";
import { getSalaryPreviewForDate } from "@/lib/actions/salary-preview";
import { getUsers } from "@/lib/actions/users";
import type { PayrollCalculationResult } from "@/lib/payroll-calculation-service";
import { buildSelectItems } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  LabeledSelectValue,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";

type UserOption = {
  id: string;
  name: string;
  departmentName: string | null;
  jobLevel: { name: string } | null;
};

function formatUserLabel(user: UserOption) {
  const meta = [user.departmentName, user.jobLevel?.name].filter(Boolean).join(" / ");
  return meta ? `${user.name}（${meta}）` : user.name;
}

function formatHours(value?: number) {
  return `${(value ?? 0).toFixed(1)}h`;
}

function formatPercent(value?: number) {
  return `${value ?? 0}%`;
}

function formatEmployeeRule(preview: PayrollCalculationResult) {
  const source = preview.employeePayRule.source === "DEFAULT" ? "默认规则" : "员工规则";
  return `${source} · ${preview.employeePayRule.payMode}`;
}

export default function SalaryCalculatorPage() {
  const [users, setUsers] = useState<UserOption[]>([]);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedUser, setSelectedUser] = useState<UserOption | null>(null);
  const [salaryPreview, setSalaryPreview] = useState<PayrollCalculationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [isPending, startTransition] = useTransition();

  const userItems = useMemo(
    () => buildSelectItems(users.map((user) => [user.id, formatUserLabel(user)])),
    [users],
  );

  useEffect(() => {
    const loadUsers = async () => {
      try {
        const usersResult = await getUsers();
        if (Array.isArray(usersResult)) {
          setUsers(usersResult.map((user) => ({
            id: user.id,
            name: user.name,
            departmentName: user.departmentName,
            jobLevel: user.jobLevel,
          })));
        } else {
          toast.error("获取用户列表失败");
        }
      } catch (error) {
        console.error("加载用户列表失败:", error);
        toast.error("加载用户列表失败");
      }
    };

    void loadUsers();
  }, []);

  function loadSalaryPreview(userId: string) {
    setLoading(true);
    startTransition(async () => {
      try {
        setSalaryPreview(null);
        setSelectedUser(users.find((user) => user.id === userId) ?? null);
        const result = await getSalaryPreviewForDate(userId, new Date());
        if (result.success && result.data) {
          setSalaryPreview(result.data);
        } else {
          toast.error(`获取计薪结果失败：${result.message}`);
        }
      } finally {
        setLoading(false);
      }
    });
  }

  function handleUserChange(value: string | null | undefined) {
    const userId = value ?? "";
    setSelectedUserId(userId);
    if (userId) {
      loadSalaryPreview(userId);
    } else {
      setSelectedUser(null);
      setSalaryPreview(null);
    }
  }

  const busy = loading || isPending;

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold">薪资计算器</h1>
        <p className="mt-1 text-muted-foreground">
          选择员工后读取日报、假勤、员工计薪规则和薪资规则，使用统一计薪服务生成本周计薪预览。
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">选择员工</CardTitle>
          <CardDescription>下拉选项显示员工姓名、部门和岗位。</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            <Label>员工</Label>
            <Select
              value={selectedUserId}
              items={userItems}
              onValueChange={handleUserChange}
              disabled={busy}
            >
              <SelectTrigger className="w-full">
                <LabeledSelectValue
                  items={userItems}
                  placeholder="选择要计算薪资的员工"
                />
              </SelectTrigger>
              <SelectContent>
                {users.map((user) => (
                  <SelectItem key={user.id} value={user.id}>
                    {formatUserLabel(user)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            type="button"
            variant="outline"
            disabled={busy || !selectedUserId}
            onClick={() => loadSalaryPreview(selectedUserId)}
          >
            <Calculator className="mr-2 h-4 w-4" />
            {busy ? "计算中..." : "刷新计薪结果"}
          </Button>
        </CardContent>
      </Card>

      {selectedUser && salaryPreview ? (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>{selectedUser.name} 的本周计薪结果</CardTitle>
                <CardDescription>
                  计算时间：{format(new Date(salaryPreview.calculatedAt), "yyyy-MM-dd HH:mm")}
                </CardDescription>
              </div>
              <Badge>{formatEmployeeRule(salaryPreview)}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <Metric label="项目工时" value={formatHours(salaryPreview.workHours)} />
              <Metric label="年假小时" value={formatHours(salaryPreview.annualLeaveHours)} />
              <Metric label="病假小时" value={formatHours(salaryPreview.sickLeaveHours)} />
              <Metric label="事假小时" value={formatHours(salaryPreview.personalLeaveHours)} />
              <Metric label="调休假小时" value={formatHours(salaryPreview.compTimeHours)} />
              <Metric label="计薪小时" value={formatHours(salaryPreview.salaryHours)} />
              <Metric label="计薪天数" value={salaryPreview.salaryDays.toFixed(2)} />
              <Metric label="每日标准工时" value={formatHours(salaryPreview.standardDailyHours)} />
              <Metric label="本周标准工时" value={formatHours(salaryPreview.standardWeeklyHours)} />
            </div>

            <Separator />

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <h3 className="font-medium">计薪比例</h3>
                <RateRow label="项目工时" value={formatPercent(salaryPreview.workPayPercentage)} />
                <RateRow label="年假" value={formatPercent(salaryPreview.annualLeavePayPercentage)} />
                <RateRow label="病假" value={formatPercent(salaryPreview.sickLeavePayPercentage)} />
                <RateRow label="事假" value={formatPercent(salaryPreview.personalLeavePayPercentage)} />
                <RateRow label="调休" value={formatPercent(salaryPreview.compTimePayPercentage)} />
              </div>

              <div className="space-y-2">
                <h3 className="font-medium">使用规则</h3>
                <RateRow label="员工计薪规则" value={formatEmployeeRule(salaryPreview)} />
                <RateRow
                  label="薪资规则生效日期"
                  value={salaryPreview.ruleEffectiveFrom ?? "默认规则"}
                />
                <RateRow
                  label="年假余额不足不计薪"
                  value={formatHours(salaryPreview.nonPayableAnnualLeaveHours)}
                />
                <RateRow
                  label="调休余额不足不计薪"
                  value={formatHours(salaryPreview.nonPayableCompTimeHours)}
                />
              </div>
            </div>

            {salaryPreview.nonPayableLeaveReasons.length > 0 ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <div className="font-medium">不计薪原因</div>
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
            请选择员工查看统一计薪服务生成的本周计薪拆分。
          </CardContent>
        </Card>
      )}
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
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}
