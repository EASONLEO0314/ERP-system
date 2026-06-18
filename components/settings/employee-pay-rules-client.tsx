"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { format } from "date-fns";
import { EmployeePayMode, EmployeeType } from "@prisma/client";
import { toast } from "sonner";
import {
  createOrUpdateEmployeePayRule,
  getEmployeePayRuleUsers,
  getEmployeePayRules,
} from "@/lib/actions/employee-pay-rules";
import { getDefaultEmployeePayRule } from "@/lib/employee-pay-rules";
import { buildSelectItems, setSelectValue } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  LabeledSelectValue,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type EmployeePayRuleRow = NonNullable<
  Awaited<ReturnType<typeof getEmployeePayRules>>["data"]
>[number];
type EmployeePayRuleUser = Awaited<ReturnType<typeof getEmployeePayRuleUsers>>[number];

const employeeTypeLabels: Record<EmployeeType, string> = {
  [EmployeeType.FULL_TIME]: "全职员工",
  [EmployeeType.INTERN]: "实习员工",
  [EmployeeType.PART_TIME]: "兼职/临时员工",
  [EmployeeType.CONTRACTOR]: "外包/预留",
};

const payModeLabels: Record<EmployeePayMode, string> = {
  [EmployeePayMode.FULL_TIME_DAILY_8H]: "全职固定 8h",
  [EmployeePayMode.FULL_TIME_WEEKLY_40H]: "全职周 40h",
  [EmployeePayMode.INTERN_HOURLY]: "实习小时制",
  [EmployeePayMode.PART_TIME_HOURLY]: "兼职小时制（预留）",
};

function userLabel(user: EmployeePayRuleUser) {
  const meta = [user.departmentName, user.jobLevelName].filter(Boolean).join(" / ");
  return meta ? `${user.name}（${meta}）` : user.name;
}

function todayInputValue() {
  return format(new Date(), "yyyy-MM-dd");
}

export function EmployeePayRulesClient() {
  const defaultRule = getDefaultEmployeePayRule();
  const [rules, setRules] = useState<EmployeePayRuleRow[]>([]);
  const [users, setUsers] = useState<EmployeePayRuleUser[]>([]);
  const [editingRule, setEditingRule] = useState<EmployeePayRuleRow | null>(null);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [employeeType, setEmployeeType] = useState<EmployeeType>(defaultRule.employeeType);
  const [payMode, setPayMode] = useState<EmployeePayMode>(defaultRule.payMode);
  const [effectiveFrom, setEffectiveFrom] = useState(todayInputValue());
  const [enabled, setEnabled] = useState(true);
  const [note, setNote] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isPending, startTransition] = useTransition();

  const userItems = useMemo(
    () => buildSelectItems(users.map((user) => [user.id, userLabel(user)])),
    [users],
  );
  const employeeTypeItems = useMemo(
    () => buildSelectItems(Object.entries(employeeTypeLabels)),
    [],
  );
  const payModeItems = useMemo(
    () => buildSelectItems(Object.entries(payModeLabels)),
    [],
  );

  async function loadData() {
    setIsLoading(true);
    try {
      const [rulesResult, userResult] = await Promise.all([
        getEmployeePayRules(),
        getEmployeePayRuleUsers(),
      ]);

      if (rulesResult.success && rulesResult.data) {
        setRules(rulesResult.data);
      } else {
        toast.error(rulesResult.message);
      }
      setUsers(userResult);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  function resetForm() {
    setEditingRule(null);
    setSelectedUserId("");
    setEmployeeType(defaultRule.employeeType);
    setPayMode(defaultRule.payMode);
    setEffectiveFrom(todayInputValue());
    setEnabled(true);
    setNote("");
  }

  function startEdit(rule: EmployeePayRuleRow) {
    setEditingRule(rule);
    setSelectedUserId(rule.userId);
    setEmployeeType(rule.employeeType);
    setPayMode(rule.payMode);
    setEffectiveFrom(format(new Date(rule.effectiveFrom), "yyyy-MM-dd"));
    setEnabled(rule.enabled);
    setNote(rule.note ?? "");
  }

  function handleSave() {
    startTransition(async () => {
      const result = await createOrUpdateEmployeePayRule({
        id: editingRule?.id,
        userId: selectedUserId,
        employeeType,
        payMode,
        standardDailyHours: 8,
        standardWeeklyHours: 40,
        effectiveFrom,
        enabled,
        note,
      });

      toast[result.success ? "success" : "error"](result.message);
      if (result.success) {
        resetForm();
        await loadData();
      }
    });
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold">员工计薪规则配置</h1>
        <p className="mt-1 text-muted-foreground">
          超级管理员为员工配置当前生效的计薪规则；未配置员工走系统默认规则。
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">系统默认规则</CardTitle>
          <CardDescription>
            未配置员工规则时，默认按全职固定 8h、每日标准工时 8 小时、每周标准工时 40 小时处理。
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-4">
          <div>
            <p className="text-muted-foreground">员工类型</p>
            <p className="font-medium">{employeeTypeLabels[defaultRule.employeeType]}</p>
          </div>
          <div>
            <p className="text-muted-foreground">计薪模式</p>
            <p className="font-medium">{payModeLabels[defaultRule.payMode]}</p>
          </div>
          <div>
            <p className="text-muted-foreground">每日标准工时</p>
            <p className="font-medium">{defaultRule.standardDailyHours} 小时</p>
          </div>
          <div>
            <p className="text-muted-foreground">每周标准工时</p>
            <p className="font-medium">{defaultRule.standardWeeklyHours} 小时</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {editingRule ? "编辑员工规则" : "新增员工规则"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>员工</Label>
              <Select
                value={selectedUserId}
                items={userItems}
                onValueChange={setSelectValue(setSelectedUserId)}
                disabled={isPending}
              >
                <SelectTrigger className="w-full">
                  <LabeledSelectValue items={userItems} placeholder="选择员工" />
                </SelectTrigger>
                <SelectContent>
                  {users.map((user) => (
                    <SelectItem key={user.id} value={user.id}>
                      {userLabel(user)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>员工类型</Label>
              <Select
                value={employeeType}
                items={employeeTypeItems}
                onValueChange={setSelectValue((value) => setEmployeeType(value as EmployeeType))}
                disabled={isPending}
              >
                <SelectTrigger className="w-full">
                  <LabeledSelectValue items={employeeTypeItems} />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(employeeTypeLabels).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>计薪模式</Label>
              <Select
                value={payMode}
                items={payModeItems}
                onValueChange={setSelectValue((value) => setPayMode(value as EmployeePayMode))}
                disabled={isPending}
              >
                <SelectTrigger className="w-full">
                  <LabeledSelectValue items={payModeItems} />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(payModeLabels).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="effectiveFrom">生效日期</Label>
              <Input
                id="effectiveFrom"
                type="date"
                value={effectiveFrom}
                onChange={(event) => setEffectiveFrom(event.target.value)}
                disabled={isPending}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(event) => setEnabled(event.target.checked)}
              disabled={isPending}
            />
            启用为当前规则
          </label>

          <div className="space-y-2">
            <Label htmlFor="note">备注</Label>
            <Textarea
              id="note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="例如：2026 年起按实习小时制计薪"
              disabled={isPending}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button onClick={handleSave} disabled={isPending || !selectedUserId}>
              {isPending ? "保存中..." : editingRule ? "保存修改" : "创建规则"}
            </Button>
            {editingRule ? (
              <Button variant="outline" onClick={resetForm} disabled={isPending}>
                取消编辑
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">员工规则列表</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-8 text-center text-muted-foreground">加载中...</p>
          ) : rules.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">
              暂无员工计薪规则，所有员工当前使用系统默认规则。
            </p>
          ) : (
            <div className="space-y-3">
              {rules.map((rule) => (
                <div
                  key={rule.id}
                  className="grid gap-3 rounded-lg border p-4 md:grid-cols-[1fr_auto]"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{rule.userName}</p>
                      <Badge variant={rule.enabled ? "default" : "secondary"}>
                        {rule.enabled ? "启用" : "停用"}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {[rule.departmentName, rule.jobLevelName].filter(Boolean).join(" / ") || "未设置部门/岗位"}
                    </p>
                    <p className="text-sm">
                      {employeeTypeLabels[rule.employeeType]} · {payModeLabels[rule.payMode]} ·
                      生效日期 {format(new Date(rule.effectiveFrom), "yyyy-MM-dd")}
                    </p>
                    {rule.note ? (
                      <p className="text-sm text-muted-foreground">{rule.note}</p>
                    ) : null}
                  </div>
                  <div className="flex items-center">
                    <Button variant="outline" size="sm" onClick={() => startEdit(rule)}>
                      编辑
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
