"use client";

import React, { useState, useEffect } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { z } from "zod";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  salaryRuleConfigSchema
} from "@/lib/dto/salary-rules.dto";
import {
  createOrUpdateSalaryRuleConfig,
  deleteSalaryRuleConfig,
  getSalaryRuleConfigs,
} from "@/lib/actions/salary-rules";
import { getProjects } from "@/lib/actions/projects";
import { getUsers } from "@/lib/actions/users";

// 定义薪资规则的类型
type SalaryRule = {
  id: string;
  projectId: string | null;
  userId: string | null;
  hourlyRatePercentage: number;
  annualLeavePayPercentage: number;
  compTimePayPercentage: number;
  personalLeavePayPercentage: number;
  standardDailyHours: number;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  projectName: string | null;
  userName: string | null;
  createdAt: Date;
  updatedAt: Date;
};

const GLOBAL_RULE_VALUE = "global";

function normalizeOptionalSelectValue(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || value === GLOBAL_RULE_VALUE || value === "") {
    return null;
  }

  return value;
}

const SalaryRuleConfigPage = () => {
  const [rules, setRules] = useState<SalaryRule[]>([]);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [users, setUsers] = useState<{ id: string; name: string }[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingRule, setEditingRule] = useState<SalaryRule | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);

  // 加载规则列表
  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      try {
        // 加载规则
        const rulesResult = await getSalaryRuleConfigs();
        if (rulesResult.success && rulesResult.data) {
          setRules(rulesResult.data.map(rule => ({
            ...rule,
            effectiveFrom: new Date(rule.effectiveFrom),
            effectiveTo: rule.effectiveTo ? new Date(rule.effectiveTo) : null,
            createdAt: new Date(rule.createdAt),
            updatedAt: new Date(rule.updatedAt),
          })));
        } else {
          toast.error("获取薪资规则失败：" + rulesResult.message);
        }

        // 加载项目列表
        const projectsResult = await getProjects();
        setProjects(projectsResult.projects.map(p => ({ id: p.id, name: p.name })));

        // 加载用户列表
        const usersResult = await getUsers();
        if (Array.isArray(usersResult)) {
          setUsers(usersResult.map(u => ({ id: u.id, name: u.name })));
        } else {
          toast.error("获取用户列表失败");
        }
      } catch (error) {
        console.error("加载数据时出错：", error);
        toast.error("加载数据失败");
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, []);

  const handleSaveRule = async (formData: FormData) => {
    try {
      // 构建输入对象
      const input: z.infer<typeof salaryRuleConfigSchema> = {
        id: formData.get("id") as string || undefined,
        projectId: normalizeOptionalSelectValue(formData.get("projectId")),
        userId: normalizeOptionalSelectValue(formData.get("userId")),
        hourlyRatePercentage: parseFloat(formData.get("hourlyRatePercentage") as string) || 100.0,
        annualLeavePayPercentage: parseFloat(formData.get("annualLeavePayPercentage") as string) || 100.0,
        compTimePayPercentage: parseFloat(formData.get("compTimePayPercentage") as string) || 100.0,
        personalLeavePayPercentage: parseFloat(formData.get("personalLeavePayPercentage") as string) || 0.0,
        standardDailyHours: parseFloat(formData.get("standardDailyHours") as string) || 8.0,
        effectiveFrom: formData.get("effectiveFrom") as string,
        effectiveTo: formData.get("effectiveTo") as string || null,
      };

      const result = await createOrUpdateSalaryRuleConfig(input);

      if (result.success) {
        toast.success(result.message);
        setShowCreateDialog(false);
        setEditingRule(null);

        // 重新加载数据
        const rulesResult = await getSalaryRuleConfigs();
        if (rulesResult.success && rulesResult.data) {
          setRules(rulesResult.data.map(rule => ({
            ...rule,
            effectiveFrom: new Date(rule.effectiveFrom),
            effectiveTo: rule.effectiveTo ? new Date(rule.effectiveTo) : null,
            createdAt: new Date(rule.createdAt),
            updatedAt: new Date(rule.updatedAt),
          })));
        }
      } else {
        toast.error(result.message);
      }
    } catch (error) {
      console.error("保存规则时出错：", error);
      toast.error("保存规则失败");
    }
  };

  const handleDeleteRule = async (id: string) => {
    if (!confirm("确定要删除这个薪资规则吗？")) {
      return;
    }

    try {
      const result = await deleteSalaryRuleConfig(id);

      if (result.success) {
        toast.success(result.message);

        // 重新加载数据
        const rulesResult = await getSalaryRuleConfigs();
        if (rulesResult.success && rulesResult.data) {
          setRules(rulesResult.data.map(rule => ({
            ...rule,
            effectiveFrom: new Date(rule.effectiveFrom),
            effectiveTo: rule.effectiveTo ? new Date(rule.effectiveTo) : null,
            createdAt: new Date(rule.createdAt),
            updatedAt: new Date(rule.updatedAt),
          })));
        }
      } else {
        toast.error(result.message);
      }
    } catch (error) {
      console.error("删除规则时出错：", error);
      toast.error("删除规则失败");
    }
  };

  const handleEditClick = (rule: SalaryRule) => {
    setEditingRule(rule);
    setShowCreateDialog(true);
  };

  const handleCreateClick = () => {
    setEditingRule(null);
    setShowCreateDialog(true);
  };

  const handleDialogClose = () => {
    setShowCreateDialog(false);
    setEditingRule(null);
  };

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">假勤计薪规则配置</h1>
          <p className="text-muted-foreground mt-1">
            管理薪资计算规则，包括项目工时计薪比例、请假计薪比例等
          </p>
        </div>
        <Button onClick={handleCreateClick}>新建规则</Button>
      </div>

      {/* 规则列表 */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {isLoading ? (
          <div className="col-span-full py-10 text-center text-muted-foreground">
            加载中...
          </div>
        ) : rules.length === 0 ? (
          <div className="col-span-full py-10 text-center text-muted-foreground">
            暂无薪资规则，请点击右上角按钮新建规则
          </div>
        ) : (
          rules.map((rule) => (
            <Card key={rule.id} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  {rule.userName ? `${rule.userName} 规则` :
                   rule.projectName ? `${rule.projectName} 项目规则` :
                   "全局规则"}
                </CardTitle>
                <CardDescription>
                  生效日期: {format(new Date(rule.effectiveFrom), "yyyy-MM-dd")}
                  {rule.effectiveTo && ` 至 ${format(new Date(rule.effectiveTo), "yyyy-MM-dd")}`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">项目工时计薪:</span>
                    <span>{rule.hourlyRatePercentage}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">年假计薪:</span>
                    <span>{rule.annualLeavePayPercentage}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">调休假计薪:</span>
                    <span>{rule.compTimePayPercentage}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">事假计薪:</span>
                    <span>{rule.personalLeavePayPercentage}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">日标准工时:</span>
                    <span>{rule.standardDailyHours} 小时</span>
                  </div>
                </div>
                <div className="flex justify-between mt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleEditClick(rule)}
                  >
                    编辑
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDeleteRule(rule.id)}
                    className="text-destructive hover:text-destructive"
                  >
                    删除
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* 新建/编辑规则对话框 */}
      <Dialog open={showCreateDialog} onOpenChange={handleDialogClose}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingRule ? "编辑薪资规则" : "新建薪资规则"}
            </DialogTitle>
            <DialogDescription>
              {editingRule
                ? "修改薪资规则配置，生效日期不可与其他规则冲突"
                : "创建新的薪资规则配置，生效日期不可与其他规则冲突"}
            </DialogDescription>
          </DialogHeader>

          <form action={handleSaveRule} className="space-y-4">
            <input type="hidden" name="id" defaultValue={editingRule?.id} />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 项目选择 */}
              <div className="space-y-2">
                <Label htmlFor="projectId">关联项目（可选）</Label>
                <Select name="projectId" defaultValue={editingRule?.projectId ?? GLOBAL_RULE_VALUE}>
                  <SelectTrigger>
                    <SelectValue placeholder="选择项目（不选则为全局规则）" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={GLOBAL_RULE_VALUE}>全局规则</SelectItem>
                    {projects.map((project) => (
                      <SelectItem key={project.id} value={project.id}>
                        {project.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* 用户选择 */}
              <div className="space-y-2">
                <Label htmlFor="userId">关联用户（可选）</Label>
                <Select name="userId" defaultValue={editingRule?.userId ?? GLOBAL_RULE_VALUE}>
                  <SelectTrigger>
                    <SelectValue placeholder="选择用户（不选则为全局规则）" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={GLOBAL_RULE_VALUE}>全局规则</SelectItem>
                    {users.map((user) => (
                      <SelectItem key={user.id} value={user.id}>
                        {user.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 项目工时计薪比例 */}
              <div className="space-y-2">
                <Label htmlFor="hourlyRatePercentage">项目工时计薪比例 (%)</Label>
                <Input
                  id="hourlyRatePercentage"
                  name="hourlyRatePercentage"
                  type="number"
                  min="0"
                  max="1000"
                  step="0.1"
                  defaultValue={editingRule?.hourlyRatePercentage || 100.0}
                  placeholder="100.0"
                />
                <p className="text-xs text-muted-foreground">
                  项目工作时间的薪资计算比例，默认100%
                </p>
              </div>

              {/* 年假计薪比例 */}
              <div className="space-y-2">
                <Label htmlFor="annualLeavePayPercentage">年假计薪比例 (%)</Label>
                <Input
                  id="annualLeavePayPercentage"
                  name="annualLeavePayPercentage"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  defaultValue={editingRule?.annualLeavePayPercentage || 100.0}
                  placeholder="100.0"
                />
                <p className="text-xs text-muted-foreground">
                  年假期间的薪资计算比例，默认100%
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 调休假计薪比例 */}
              <div className="space-y-2">
                <Label htmlFor="compTimePayPercentage">调休假计薪比例 (%)</Label>
                <Input
                  id="compTimePayPercentage"
                  name="compTimePayPercentage"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  defaultValue={editingRule?.compTimePayPercentage || 100.0}
                  placeholder="100.0"
                />
                <p className="text-xs text-muted-foreground">
                  调休假期间的薪资计算比例，默认100%
                </p>
              </div>

              {/* 事假计薪比例 */}
              <div className="space-y-2">
                <Label htmlFor="personalLeavePayPercentage">事假计薪比例 (%)</Label>
                <Input
                  id="personalLeavePayPercentage"
                  name="personalLeavePayPercentage"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  defaultValue={editingRule?.personalLeavePayPercentage || 0.0}
                  placeholder="0.0"
                />
                <p className="text-xs text-muted-foreground">
                  事假期间的薪资计算比例，默认0%
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="standardDailyHours">每日标准工时</Label>
              <Input
                id="standardDailyHours"
                name="standardDailyHours"
                type="number"
                min="1"
                max="24"
                step="0.1"
                defaultValue={editingRule?.standardDailyHours || 8.0}
                placeholder="8.0"
              />
              <p className="text-xs text-muted-foreground">
                每日标准工作小时数，默认8小时
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 生效日期 */}
              <div className="space-y-2">
                <Label htmlFor="effectiveFrom">生效日期</Label>
                <Input
                  id="effectiveFrom"
                  name="effectiveFrom"
                  type="datetime-local"
                  defaultValue={
                    editingRule
                      ? format(new Date(editingRule.effectiveFrom), "yyyy-MM-dd'T'HH:mm")
                      : format(new Date(), "yyyy-MM-dd'T'HH:mm")
                  }
                  required
                />
                <p className="text-xs text-muted-foreground">
                  规则开始生效的日期时间
                </p>
              </div>

              {/* 失效日期 */}
              <div className="space-y-2">
                <Label htmlFor="effectiveTo">失效日期（可选）</Label>
                <Input
                  id="effectiveTo"
                  name="effectiveTo"
                  type="datetime-local"
                  defaultValue={
                    editingRule?.effectiveTo
                      ? format(new Date(editingRule.effectiveTo), "yyyy-MM-dd'T'HH:mm")
                      : ""
                  }
                />
                <p className="text-xs text-muted-foreground">
                  规则失效的日期时间（留空表示永久有效）
                </p>
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-4">
              <Button type="button" variant="outline" onClick={handleDialogClose}>
                取消
              </Button>
              <Button type="submit">
                {editingRule ? "更新规则" : "创建规则"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SalaryRuleConfigPage;
