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
import { Trash2, Plus } from "lucide-react";
import { sickLeaveRuleSchema } from "@/lib/dto/sick-leave-rules.dto";
import {
  createOrUpdateSickLeaveRule,
  deleteSickLeaveRule,
  getSickLeaveRules,
} from "@/lib/actions/sick-leave-rules";
import { getProjects } from "@/lib/actions/projects";
import { getUsers } from "@/lib/actions/users";

// 定义病假分段规则类型
type SickLeaveBracket = {
  from: number;
  to: number | null;
  percentage: number;
};

type SickLeaveRule = {
  id: string;
  name: string;
  userId: string | null;
  projectId: string | null;
  brackets: SickLeaveBracket[];
  effectiveFrom: Date;
  effectiveTo: Date | null;
  enabled: boolean;
  remark: string | null;
  userName: string | null;
  projectName: string | null;
  createdAt: Date;
  updatedAt: Date;
};

const SickLeaveRuleConfigPage = () => {
  const [rules, setRules] = useState<SickLeaveRule[]>([]);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [users, setUsers] = useState<{ id: string; name: string }[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingRule, setEditingRule] = useState<SickLeaveRule | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [brackets, setBrackets] = useState<SickLeaveBracket[]>([{ from: 1, to: 5, percentage: 80 }]);

  // 加载规则列表
  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      try {
        // 加载规则
        const rulesResult = await getSickLeaveRules();
        if (rulesResult.success && rulesResult.data) {
          setRules(rulesResult.data.map(rule => ({
            ...rule,
            effectiveFrom: new Date(rule.effectiveFrom),
            effectiveTo: rule.effectiveTo ? new Date(rule.effectiveTo) : null,
            createdAt: new Date(rule.createdAt),
            updatedAt: new Date(rule.updatedAt),
          })));
        } else {
          toast.error("获取病假分段计薪规则失败：" + rulesResult.message);
        }

        // 加载项目列表
        const projectsResult = await getProjects();
        if (Array.isArray(projectsResult)) {
          setProjects(projectsResult.map(p => ({ id: p.id, name: p.name })));
        } else {
          toast.error("获取项目列表失败");
        }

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

  const handleAddBracket = () => {
    setBrackets([...brackets, { from: 1, to: null, percentage: 100 }]);
  };

  const handleRemoveBracket = (index: number) => {
    if (brackets.length <= 1) {
      toast.error("至少需要一个病假分段规则");
      return;
    }
    const newBrackets = [...brackets];
    newBrackets.splice(index, 1);
    setBrackets(newBrackets);
  };

  const handleBracketChange = <K extends keyof SickLeaveBracket>(
    index: number,
    field: K,
    value: SickLeaveBracket[K],
  ) => {
    const newBrackets = [...brackets];
    newBrackets[index] = { ...newBrackets[index], [field]: value };
    setBrackets(newBrackets);
  };

  const handleSaveRule = async (formData: FormData) => {
    try {
      // 获取病假分段规则数据
      const bracketCount = parseInt(formData.get("bracketCount") as string);
      const newBrackets: SickLeaveBracket[] = [];

      for (let i = 0; i < bracketCount; i++) {
        const from = parseInt(formData.get(`from-${i}`) as string);
        const toRaw = formData.get(`to-${i}`) as string;
        const to = toRaw === "" ? null : parseInt(toRaw);
        const percentage = parseFloat(formData.get(`percentage-${i}`) as string);

        newBrackets.push({ from, to, percentage });
      }

      // 构建输入对象
      const input: z.infer<typeof sickLeaveRuleSchema> = {
        id: formData.get("id") as string || undefined,
        name: (formData.get("name") as string) || "Sick leave template",
        userId: formData.get("userId") as string || null,
        projectId: formData.get("projectId") as string || null,
        brackets: newBrackets.map((bracket) => ({
          from: bracket.from,
          percentage: bracket.percentage,
          ...(bracket.to === null ? {} : { to: bracket.to }),
        })),
        effectiveFrom: formData.get("effectiveFrom") as string,
        effectiveTo: formData.get("effectiveTo") as string || null,
        enabled: formData.get("enabled") !== "false",
        remark: (formData.get("remark") as string) || null,
      };

      const result = await createOrUpdateSickLeaveRule(input);

      if (result.success) {
        toast.success(result.message);
        setShowCreateDialog(false);
        setEditingRule(null);

        // 重新加载数据
        const rulesResult = await getSickLeaveRules();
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
    if (!confirm("确定要删除这个病假分段计薪规则吗？")) {
      return;
    }

    try {
      const result = await deleteSickLeaveRule(id);

      if (result.success) {
        toast.success(result.message);

        // 重新加载数据
        const rulesResult = await getSickLeaveRules();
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

  const handleEditClick = (rule: SickLeaveRule) => {
    setEditingRule(rule);
    setBrackets(rule.brackets);
    setShowCreateDialog(true);
  };

  const handleCreateClick = () => {
    setEditingRule(null);
    setBrackets([{ from: 1, to: 5, percentage: 80 }]); // 默认示例
    setShowCreateDialog(true);
  };

  const handleDialogClose = () => {
    setShowCreateDialog(false);
    setEditingRule(null);
    setBrackets([{ from: 1, to: 5, percentage: 80 }]);
  };

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">病假分段计薪规则配置</h1>
          <p className="text-muted-foreground mt-1">
            配置病假按累计天数分段计薪规则，如第1-5天80%，第6-20天60%，第21天以后40%
          </p>
        </div>
        <Button onClick={handleCreateClick}>新建规则</Button>
      </div>

      {/* 规则列表 */}
      <div className="grid gap-4">
        {isLoading ? (
          <div className="py-10 text-center text-muted-foreground">
            加载中...
          </div>
        ) : rules.length === 0 ? (
          <div className="py-10 text-center text-muted-foreground">
            暂无病假分段计薪规则，请点击右上角按钮新建规则
          </div>
        ) : (
          rules.map((rule) => (
            <Card key={rule.id} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  {rule.userName ? `${rule.userName} 病假规则` :
                   rule.projectName ? `${rule.projectName} 项目病假规则` :
                   "全局病假规则"}
                </CardTitle>
                <CardDescription>
                  生效日期: {format(new Date(rule.effectiveFrom), "yyyy-MM-dd")}
                  {rule.effectiveTo && ` 至 ${format(new Date(rule.effectiveTo), "yyyy-MM-dd")}`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="mb-4">
                  <h4 className="font-medium mb-2">病假分段规则:</h4>
                  <div className="space-y-1 text-sm">
                    {rule.brackets.map((bracket, idx) => (
                      <div key={idx} className="flex justify-between pl-4">
                        <span>
                          {bracket.to
                            ? `第 ${bracket.from}-${bracket.to} 天`
                            : `第 ${bracket.from} 天及以后`}
                        </span>
                        <span>{bracket.percentage}%</span>
                      </div>
                    ))}
                  </div>
                </div>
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
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingRule ? "编辑病假分段计薪规则" : "新建病假分段计薪规则"}
            </DialogTitle>
            <DialogDescription>
              {editingRule
                ? "修改病假分段计薪规则配置，生效日期不可与其他规则冲突"
                : "创建新的病假分段计薪规则配置，生效日期不可与其他规则冲突"}
            </DialogDescription>
          </DialogHeader>

          <form action={handleSaveRule} className="space-y-6">
            <input type="hidden" name="id" defaultValue={editingRule?.id} />
            <input type="hidden" name="bracketCount" value={brackets.length} />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">模板名称</Label>
                <Input
                  id="name"
                  name="name"
                  defaultValue={editingRule?.name || "Sick leave template"}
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
              {/* 项目选择 */}
              <div className="space-y-2">
                <Label htmlFor="projectId">关联项目（可选）</Label>
                <Select name="projectId" defaultValue={editingRule?.projectId || ""}>
                  <SelectTrigger>
                    <SelectValue placeholder="选择项目（不选则为全局或用户规则）" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">全局/用户规则</SelectItem>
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
                <Select name="userId" defaultValue={editingRule?.userId || ""}>
                  <SelectTrigger>
                    <SelectValue placeholder="选择用户（不选则为全局规则）" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">全局规则</SelectItem>
                    {users.map((user) => (
                      <SelectItem key={user.id} value={user.id}>
                        {user.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="remark">备注</Label>
              <Input id="remark" name="remark" defaultValue={editingRule?.remark || ""} />
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-medium">病假分段规则</h3>
                <Button type="button" variant="outline" size="sm" onClick={handleAddBracket}>
                  <Plus className="h-4 w-4 mr-1" />
                  添加区间
                </Button>
              </div>

              {brackets.map((bracket, index) => (
                <Card key={index} className="p-4">
                  <div className="grid grid-cols-12 gap-2 items-end">
                    <div className="col-span-5">
                      <Label htmlFor={`from-${index}`}>起始天数</Label>
                      <Input
                        id={`from-${index}`}
                        name={`from-${index}`}
                        type="number"
                        min="1"
                        defaultValue={bracket.from}
                        onChange={(e) => handleBracketChange(index, 'from', parseInt(e.target.value))}
                        required
                      />
                    </div>
                    <div className="col-span-1 text-center font-bold">至</div>
                    <div className="col-span-4">
                      <Label htmlFor={`to-${index}`}>结束天数（留空表示无限）</Label>
                      <Input
                        id={`to-${index}`}
                        name={`to-${index}`}
                        type="number"
                        min={bracket.from.toString()}
                        defaultValue={bracket.to || ""}
                        onChange={(e) => handleBracketChange(index, 'to', e.target.value === "" ? null : parseInt(e.target.value))}
                      />
                    </div>
                    <div className="col-span-1">
                      <Label htmlFor={`percentage-${index}`}>%</Label>
                      <Input
                        id={`percentage-${index}`}
                        name={`percentage-${index}`}
                        type="number"
                        min="0"
                        max="100"
                        step="0.1"
                        defaultValue={bracket.percentage}
                        onChange={(e) => handleBracketChange(index, 'percentage', parseFloat(e.target.value))}
                        required
                      />
                    </div>
                    <div className="col-span-1 flex justify-center">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => handleRemoveBracket(index)}
                        disabled={brackets.length <= 1}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}

              <p className="text-sm text-muted-foreground">
                注意：区间不应重叠，例如：第1-5天，第6-20天，第21天以后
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

export default SickLeaveRuleConfigPage;
