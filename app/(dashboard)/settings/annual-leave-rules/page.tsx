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
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { annualLeaveRuleSchema } from "@/lib/dto/annual-leave-rules.dto";
import {
  createOrUpdateAnnualLeaveRule,
  deleteAnnualLeaveRule,
  getAnnualLeaveRules,
  refreshAnnualLeaveQuotas,
} from "@/lib/actions/annual-leave-rules";

// 定义年假规则类型
type AnnualLeaveRule = {
  id: string;
  name: string;
  yearsOfServiceMin: number;
  yearsOfServiceMax: number | null;
  annualLeaveDays: number;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  enabled: boolean;
  remark: string | null;
  createdAt: Date;
  updatedAt: Date;
};

const AnnualLeaveRuleConfigPage = () => {
  const [rules, setRules] = useState<AnnualLeaveRule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingRule, setEditingRule] = useState<AnnualLeaveRule | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);

  // 加载规则列表
  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      try {
        // 加载规则
        const rulesResult = await getAnnualLeaveRules();
        if (rulesResult.success && rulesResult.data) {
          setRules(rulesResult.data.map(rule => ({
            ...rule,
            effectiveFrom: new Date(rule.effectiveFrom),
            effectiveTo: rule.effectiveTo ? new Date(rule.effectiveTo) : null,
            createdAt: new Date(rule.createdAt),
            updatedAt: new Date(rule.updatedAt),
          })));
        } else {
          toast.error("获取年假规则失败：" + rulesResult.message);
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
      const input: z.infer<typeof annualLeaveRuleSchema> = {
        id: formData.get("id") as string || undefined,
        name: (formData.get("name") as string) || "Annual leave rule",
        yearsOfServiceMin: parseFloat(formData.get("yearsOfServiceMin") as string) || 0,
        yearsOfServiceMax: (formData.get("yearsOfServiceMax") as string) === "" ? null : parseFloat(formData.get("yearsOfServiceMax") as string),
        annualLeaveDays: parseInt(formData.get("annualLeaveDays") as string) || 0,
        effectiveFrom: formData.get("effectiveFrom") as string,
        effectiveTo: formData.get("effectiveTo") as string || null,
        enabled: formData.get("enabled") !== "false",
        remark: (formData.get("remark") as string) || null,
      };

      const result = await createOrUpdateAnnualLeaveRule(input);

      if (result.success) {
        toast.success(result.message);
        setShowCreateDialog(false);
        setEditingRule(null);

        // 重新加载数据
        const rulesResult = await getAnnualLeaveRules();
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
    if (!confirm("确定要删除这个年假规则吗？")) {
      return;
    }

    try {
      const result = await deleteAnnualLeaveRule(id);

      if (result.success) {
        toast.success(result.message);

        // 重新加载数据
        const rulesResult = await getAnnualLeaveRules();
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

  const handleEditClick = (rule: AnnualLeaveRule) => {
    setEditingRule(rule);
    setShowCreateDialog(true);
  };

  const handleCreateClick = () => {
    setEditingRule(null);
    setShowCreateDialog(true);
  };

  const handleRefreshQuotas = async () => {
    if (!confirm("确定要刷新所有员工的年假额度吗？这将根据当前规则重新计算每个员工的年假配额。")) {
      return;
    }

    try {
      const result = await refreshAnnualLeaveQuotas();

      if (result.success) {
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }
    } catch (error) {
      console.error("刷新年假额度时出错：", error);
      toast.error("刷新年假额度失败");
    }
  };

  const handleDialogClose = () => {
    setShowCreateDialog(false);
    setEditingRule(null);
  };

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">年假规则配置</h1>
          <p className="text-muted-foreground mt-1">
            配置员工年假额度计算规则，基于累计工作年限确定年假天数
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={handleRefreshQuotas} variant="outline">
            刷新年假额度
          </Button>
          <Button onClick={handleCreateClick}>新建规则</Button>
        </div>
      </div>

      {/* 规则列表 */}
      <div className="grid gap-4">
        {isLoading ? (
          <div className="py-10 text-center text-muted-foreground">
            加载中...
          </div>
        ) : rules.length === 0 ? (
          <div className="py-10 text-center text-muted-foreground">
            暂无年假规则，请点击右上角按钮新建规则
          </div>
        ) : (
          rules.map((rule) => (
            <Card key={rule.id} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  工作年限 {rule.yearsOfServiceMin} - {rule.yearsOfServiceMax ? rule.yearsOfServiceMax : "以上"} 年
                </CardTitle>
                <CardDescription>
                  {rule.annualLeaveDays} 天年假 |
                  生效日期: {format(new Date(rule.effectiveFrom), "yyyy-MM-dd")}
                  {rule.effectiveTo && ` 至 ${format(new Date(rule.effectiveTo), "yyyy-MM-dd")}`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleEditClick(rule)}
                    className="mr-2"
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
              {editingRule ? "编辑年假规则" : "新建年假规则"}
            </DialogTitle>
            <DialogDescription>
              {editingRule
                ? "修改年假规则配置"
                : "创建新的年假规则配置"}
            </DialogDescription>
          </DialogHeader>

          <form action={handleSaveRule} className="space-y-4">
            <input type="hidden" name="id" defaultValue={editingRule?.id} />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">规则名称</Label>
                <Input
                  id="name"
                  name="name"
                  defaultValue={editingRule?.name || "Annual leave rule"}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="enabled">启用状态</Label>
                <select
                  id="enabled"
                  name="enabled"
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  defaultValue={editingRule?.enabled === false ? "false" : "true"}
                >
                  <option value="true">启用</option>
                  <option value="false">停用</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 工作年限下限 */}
              <div className="space-y-2">
                <Label htmlFor="yearsOfServiceMin">工作年限下限（年）</Label>
                <Input
                  id="yearsOfServiceMin"
                  name="yearsOfServiceMin"
                  type="number"
                  min="0"
                  step="0.1"
                  defaultValue={editingRule?.yearsOfServiceMin || 0}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  工作年限的最小值（包含）
                </p>
              </div>

              {/* 工作年限上限 */}
              <div className="space-y-2">
                <Label htmlFor="yearsOfServiceMax">工作年限上限（年）</Label>
                <Input
                  id="yearsOfServiceMax"
                  name="yearsOfServiceMax"
                  type="number"
                  min="0"
                  step="0.1"
                  defaultValue={editingRule?.yearsOfServiceMax || ""}
                  placeholder="留空表示无上限"
                />
                <p className="text-xs text-muted-foreground">
                  工作年限的最大值（包含），留空表示无上限
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="annualLeaveDays">年假天数</Label>
              <Input
                id="annualLeaveDays"
                name="annualLeaveDays"
                type="number"
                min="0"
                defaultValue={editingRule?.annualLeaveDays || 0}
                required
              />
              <p className="text-xs text-muted-foreground">
                在此工作年限范围内享有的年假天数
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 生效日期 */}
              <div className="space-y-2">
                <Label htmlFor="effectiveFrom">生效日期</Label>
                <Input
                  id="effectiveFrom"
                  name="effectiveFrom"
                  type="date"
                  defaultValue={
                    editingRule
                      ? format(new Date(editingRule.effectiveFrom), "yyyy-MM-dd")
                      : format(new Date(), "yyyy-MM-dd")
                  }
                  required
                />
                <p className="text-xs text-muted-foreground">
                  规则开始生效的日期
                </p>
              </div>

              {/* 失效日期 */}
              <div className="space-y-2">
                <Label htmlFor="effectiveTo">失效日期（可选）</Label>
                <Input
                  id="effectiveTo"
                  name="effectiveTo"
                  type="date"
                  defaultValue={
                    editingRule?.effectiveTo
                      ? format(new Date(editingRule.effectiveTo), "yyyy-MM-dd")
                      : ""
                  }
                />
                <p className="text-xs text-muted-foreground">
                  规则失效的日期（留空表示永久有效）
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="remark">备注</Label>
              <Input id="remark" name="remark" defaultValue={editingRule?.remark || ""} />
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

export default AnnualLeaveRuleConfigPage;
