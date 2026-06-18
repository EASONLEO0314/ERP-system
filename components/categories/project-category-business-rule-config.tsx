"use client";

import { useState, useTransition } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Settings } from "lucide-react";
import {
  createProjectCategoryBusinessRule,
  updateProjectCategoryBusinessRule,
  getProjectCategoryBusinessRule
} from "@/lib/actions/category-business-rules";
import { ProjectCategory } from "@prisma/client";

const projectCategoryBusinessRuleFormSchema = z.object({
  id: z.string().optional(),
  categoryId: z.string().min(1, "请选择项目类别"),
  requiredHoursPerDay: z.coerce.number().positive("每日工时必须大于0").nullable().optional(),
  maxOvertimeHours: z.coerce.number().nonnegative("加班工时不能为负数").nullable().optional(),
  requiresApproval: z.boolean().default(false),
  approvalLevel: z.enum(["BASIC", "MEDIUM", "ADVANCED"]).nullable().optional(),
  budgetControlEnabled: z.boolean().default(false),
  hourlyRate: z.coerce.number().positive("小时费率必须大于0").nullable().optional(),
  workflowType: z.string().nullable().optional(),
  reportFrequency: z.enum(["DAILY", "WEEKLY", "MONTHLY", "QUARTERLY"]).default("WEEKLY"),
  allowTimeModification: z.boolean().default(true),
});

type ProjectCategoryBusinessRuleFormInput = z.input<typeof projectCategoryBusinessRuleFormSchema>;
type ProjectCategoryBusinessRuleFormValues = z.output<typeof projectCategoryBusinessRuleFormSchema>;

type ProjectCategoryBusinessRuleConfigProps = {
  category: ProjectCategory;
  onRuleSaved?: () => void;
};

function getNumericInputValue(value: unknown): string | number {
  return typeof value === "number" || typeof value === "string" ? value : "";
}

function getTextInputValue(value: string | null | undefined): string {
  return value ?? "";
}

export function ProjectCategoryBusinessRuleConfig({
  category,
  onRuleSaved
}: ProjectCategoryBusinessRuleConfigProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [loading, setLoading] = useState(false);

  const form = useForm<ProjectCategoryBusinessRuleFormInput, unknown, ProjectCategoryBusinessRuleFormValues>({
    resolver: zodResolver(projectCategoryBusinessRuleFormSchema),
    defaultValues: {
      categoryId: category.id,
      requiredHoursPerDay: null,
      maxOvertimeHours: null,
      requiresApproval: false,
      approvalLevel: null,
      budgetControlEnabled: false,
      hourlyRate: null,
      workflowType: null,
      reportFrequency: "WEEKLY",
      allowTimeModification: true,
    },
  });

  // 当对话框打开时加载现有规则
  const handleOpenChange = async (open: boolean) => {
    setIsOpen(open);
    if (open) {
      setLoading(true);
      try {
        const result = await getProjectCategoryBusinessRule(category.id);
        if (result.success && result.data) {
          const ruleData = result.data;
          form.reset({
            id: ruleData.id,
            categoryId: category.id,
            requiredHoursPerDay: ruleData.requiredHoursPerDay,
            maxOvertimeHours: ruleData.maxOvertimeHours,
            requiresApproval: ruleData.requiresApproval,
            approvalLevel: ruleData.approvalLevel as ProjectCategoryBusinessRuleFormInput["approvalLevel"],
            budgetControlEnabled: ruleData.budgetControlEnabled,
            hourlyRate: ruleData.hourlyRate,
            workflowType: ruleData.workflowType,
            reportFrequency: ruleData.reportFrequency as ProjectCategoryBusinessRuleFormInput["reportFrequency"],
            allowTimeModification: ruleData.allowTimeModification,
          });
        } else {
          // 如果没有现有规则，重置为默认值
          form.reset({
            categoryId: category.id,
            requiredHoursPerDay: null,
            maxOvertimeHours: null,
            requiresApproval: false,
            approvalLevel: null,
            budgetControlEnabled: false,
            hourlyRate: null,
            workflowType: null,
            reportFrequency: "WEEKLY",
            allowTimeModification: true,
          });
        }
      } catch (error) {
        console.error("加载业务规则失败:", error);
        toast.error("加载业务规则失败");
      } finally {
        setLoading(false);
      }
    }
  };

  async function onSubmit(data: ProjectCategoryBusinessRuleFormValues) {
    startTransition(async () => {
      let result;

      if (data.id) {
        // 更新现有规则
        result = await updateProjectCategoryBusinessRule({
          id: data.id,
          ...data,
        });
      } else {
        // 创建新规则
        result = await createProjectCategoryBusinessRule(data);
      }

      toast[result.success ? "success" : "error"](result.message);

      if (result.success) {
        setIsOpen(false);
        onRuleSaved?.();
      }
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button variant="outline" size="sm" className="h-8 gap-1" />}>
          <Settings className="h-3.5 w-3.5" />
          <span>配置业务规则</span>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            配置项目类别业务规则 - {category.name}
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex justify-center py-8">
            <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-gray-300"></div>
          </div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              {/* 工时管理规则 */}
              <div className="border rounded-lg p-4">
                <h3 className="font-semibold mb-3">工时管理规则</h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="requiredHoursPerDay"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>每日最低工时要求</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="例如：8"
                            step="0.1"
                            {...field}
                            value={getNumericInputValue(field.value)}
                            onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : null)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="maxOvertimeHours"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>最大加班工时</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="例如：4"
                            step="0.1"
                            {...field}
                            value={getNumericInputValue(field.value)}
                            onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : null)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              {/* 审批规则 */}
              <div className="border rounded-lg p-4">
                <h3 className="font-semibold mb-3">审批规则</h3>

                <div className="space-y-4">
                  <FormField
                    control={form.control}
                    name="requiresApproval"
                    render={({ field }) => (
                      <FormItem className="flex items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel>需要审批</FormLabel>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {form.watch("requiresApproval") && (
                    <FormField
                      control={form.control}
                      name="approvalLevel"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>审批级别</FormLabel>
                          <Select
                            onValueChange={field.onChange}
                            value={field.value || undefined}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="选择审批级别" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="BASIC">基础审批</SelectItem>
                              <SelectItem value="MEDIUM">中级审批</SelectItem>
                              <SelectItem value="ADVANCED">高级审批</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                </div>
              </div>

              {/* 预算规则 */}
              <div className="border rounded-lg p-4">
                <h3 className="font-semibold mb-3">预算规则</h3>

                <div className="space-y-4">
                  <FormField
                    control={form.control}
                    name="budgetControlEnabled"
                    render={({ field }) => (
                      <FormItem className="flex items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel>启用预算控制</FormLabel>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {form.watch("budgetControlEnabled") && (
                    <FormField
                      control={form.control}
                      name="hourlyRate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>小时费率</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              placeholder="例如：100"
                              step="0.01"
                              {...field}
                              value={getNumericInputValue(field.value)}
                              onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : null)}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                </div>
              </div>

              {/* 工作流程规则 */}
              <div className="border rounded-lg p-4">
                <h3 className="font-semibold mb-3">工作流程规则</h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="workflowType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>工作流类型</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="例如：敏捷开发,瀑布模型"
                            {...field}
                            value={getTextInputValue(field.value)}
                            onChange={(event) => field.onChange(event.target.value || null)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="reportFrequency"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>报告频率</FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          value={field.value}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="选择报告频率" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="DAILY">每日</SelectItem>
                            <SelectItem value="WEEKLY">每周</SelectItem>
                            <SelectItem value="MONTHLY">每月</SelectItem>
                            <SelectItem value="QUARTERLY">每季度</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="allowTimeModification"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between rounded-lg border p-4 mt-4">
                      <div className="space-y-0.5">
                        <FormLabel>允许修改时间记录</FormLabel>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="flex justify-end space-x-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsOpen(false)}
                  disabled={isPending}
                >
                  取消
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? "保存中..." : "保存"}
                </Button>
              </div>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}
