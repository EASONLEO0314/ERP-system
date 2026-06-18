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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Settings } from "lucide-react";
import {
  createUserCategoryBusinessRule,
  updateUserCategoryBusinessRule,
  getUserCategoryBusinessRule
} from "@/lib/actions/category-business-rules";
import { UserCategory } from "@prisma/client";

const userCategoryBusinessRuleFormSchema = z.object({
  id: z.string().optional(),
  categoryId: z.string().min(1, "请选择用户类别"),
  salaryCalculationMethod: z.enum(["FIXED_MONTHLY", "HOURLY_RATE", "COMMISSION_BASED", "HYBRID"]).default("FIXED_MONTHLY"),
  baseSalary: z.coerce.number().positive("基础工资必须大于0").nullable().optional(),
  overtimeRate: z.coerce.number().positive("加班费率必须大于0").default(1.5),
  commissionRate: z.coerce.number().min(0).max(1, "提成比例应在0-1之间").nullable().optional(),
  defaultPermissions: z.string().nullable().optional(),
  maxProjectAccessCount: z.coerce.number().int().positive("最大项目访问数量必须为正整数").nullable().optional(),
  maxConcurrentProjects: z.coerce.number().int().positive("最大并发项目数必须为正整数").nullable().optional(),
  workScheduleType: z.enum(["FIXED", "FLEXIBLE"]).nullable().optional(),
  standardDailyHours: z.coerce.number().positive("标准每日工时必须大于0").nullable().optional(),
  allowedFeatures: z.string().nullable().optional(),
  restrictedFeatures: z.string().nullable().optional(),
});

type UserCategoryBusinessRuleFormInput = z.input<typeof userCategoryBusinessRuleFormSchema>;
type UserCategoryBusinessRuleFormValues = z.output<typeof userCategoryBusinessRuleFormSchema>;

type UserCategoryBusinessRuleConfigProps = {
  category: UserCategory;
  onRuleSaved?: () => void;
};

function getNumericInputValue(value: unknown): string | number {
  return typeof value === "number" || typeof value === "string" ? value : "";
}

function getTextInputValue(value: string | null | undefined): string {
  return value ?? "";
}

export function UserCategoryBusinessRuleConfig({
  category,
  onRuleSaved
}: UserCategoryBusinessRuleConfigProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [loading, setLoading] = useState(false);

  const form = useForm<UserCategoryBusinessRuleFormInput, unknown, UserCategoryBusinessRuleFormValues>({
    resolver: zodResolver(userCategoryBusinessRuleFormSchema),
    defaultValues: {
      categoryId: category.id,
      salaryCalculationMethod: "FIXED_MONTHLY",
      baseSalary: null,
      overtimeRate: 1.5,
      commissionRate: null,
      defaultPermissions: null,
      maxProjectAccessCount: null,
      maxConcurrentProjects: null,
      workScheduleType: null,
      standardDailyHours: null,
      allowedFeatures: null,
      restrictedFeatures: null,
    },
  });

  // 当对话框打开时加载现有规则
  const handleOpenChange = async (open: boolean) => {
    setIsOpen(open);
    if (open) {
      setLoading(true);
      try {
        const result = await getUserCategoryBusinessRule(category.id);
        if (result.success && result.data) {
          const ruleData = result.data;
          form.reset({
            id: ruleData.id,
            categoryId: category.id,
            salaryCalculationMethod: ruleData.salaryCalculationMethod as UserCategoryBusinessRuleFormInput["salaryCalculationMethod"],
            baseSalary: ruleData.baseSalary,
            overtimeRate: ruleData.overtimeRate,
            commissionRate: ruleData.commissionRate,
            defaultPermissions: ruleData.defaultPermissions,
            maxProjectAccessCount: ruleData.maxProjectAccessCount,
            maxConcurrentProjects: ruleData.maxConcurrentProjects,
            workScheduleType: ruleData.workScheduleType as UserCategoryBusinessRuleFormInput["workScheduleType"],
            standardDailyHours: ruleData.standardDailyHours,
            allowedFeatures: ruleData.allowedFeatures,
            restrictedFeatures: ruleData.restrictedFeatures,
          });
        } else {
          // 如果没有现有规则，重置为默认值
          form.reset({
            categoryId: category.id,
            salaryCalculationMethod: "FIXED_MONTHLY",
            baseSalary: null,
            overtimeRate: 1.5,
            commissionRate: null,
            defaultPermissions: null,
            maxProjectAccessCount: null,
            maxConcurrentProjects: null,
            workScheduleType: null,
            standardDailyHours: null,
            allowedFeatures: null,
            restrictedFeatures: null,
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

  async function onSubmit(data: UserCategoryBusinessRuleFormValues) {
    startTransition(async () => {
      let result;

      if (data.id) {
        // 更新现有规则
        result = await updateUserCategoryBusinessRule({
          id: data.id,
          ...data,
        });
      } else {
        // 创建新规则
        result = await createUserCategoryBusinessRule(data);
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
            配置用户类别业务规则 - {category.name}
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex justify-center py-8">
            <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-gray-300"></div>
          </div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              {/* 薪资计算规则 */}
              <div className="border rounded-lg p-4">
                <h3 className="font-semibold mb-3">薪资计算规则</h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="salaryCalculationMethod"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>薪资计算方法</FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          value={field.value}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="选择薪资计算方法" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="FIXED_MONTHLY">固定月薪</SelectItem>
                            <SelectItem value="HOURLY_RATE">按小时计费</SelectItem>
                            <SelectItem value="COMMISSION_BASED">基于提成</SelectItem>
                            <SelectItem value="HYBRID">混合模式</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {form.watch("salaryCalculationMethod") !== "HOURLY_RATE" && (
                    <FormField
                      control={form.control}
                      name="baseSalary"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>基础工资</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              placeholder="例如：8000"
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

                  {(form.watch("salaryCalculationMethod") === "HOURLY_RATE" ||
                    form.watch("salaryCalculationMethod") === "HYBRID") && (
                    <FormField
                      control={form.control}
                      name="overtimeRate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>加班费率</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              placeholder="例如：1.5"
                              step="0.01"
                              {...field}
                              value={getNumericInputValue(field.value)}
                              onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : 1.5)}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}

                  {(form.watch("salaryCalculationMethod") === "COMMISSION_BASED" ||
                    form.watch("salaryCalculationMethod") === "HYBRID") && (
                    <FormField
                      control={form.control}
                      name="commissionRate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>提成比例</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              placeholder="例如：0.05 表示5%"
                              step="0.001"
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

              {/* 权限规则 */}
              <div className="border rounded-lg p-4">
                <h3 className="font-semibold mb-3">权限规则</h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="defaultPermissions"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>默认权限集合</FormLabel>
                        <FormControl>
                          <Input
                            placeholder='例如：{"project":{"read": true, "edit": false}}'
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
                    name="maxProjectAccessCount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>最大项目访问数量</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="例如：10"
                            {...field}
                            value={getNumericInputValue(field.value)}
                            onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : null)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              {/* 工作安排规则 */}
              <div className="border rounded-lg p-4">
                <h3 className="font-semibold mb-3">工作安排规则</h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="maxConcurrentProjects"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>最大并发项目数</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="例如：3"
                            {...field}
                            value={getNumericInputValue(field.value)}
                            onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : null)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="workScheduleType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>工作排班类型</FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          value={field.value || undefined}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="选择工作排班类型" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="FIXED">固定排班</SelectItem>
                            <SelectItem value="FLEXIBLE">弹性排班</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="standardDailyHours"
                  render={({ field }) => (
                    <FormItem className="mt-4">
                      <FormLabel>标准每日工时</FormLabel>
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
              </div>

              {/* 功能访问控制 */}
              <div className="border rounded-lg p-4">
                <h3 className="font-semibold mb-3">功能访问控制</h3>

                <div className="space-y-4">
                  <FormField
                    control={form.control}
                    name="allowedFeatures"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>允许的功能列表</FormLabel>
                        <FormControl>
                          <Input
                            placeholder='例如：["reports", "projects", "calendar"]'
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
                    name="restrictedFeatures"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>限制的功能列表</FormLabel>
                        <FormControl>
                          <Input
                            placeholder='例如：["admin_panel", "settings"]'
                            {...field}
                            value={getTextInputValue(field.value)}
                            onChange={(event) => field.onChange(event.target.value || null)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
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
