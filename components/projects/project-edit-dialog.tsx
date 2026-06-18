"use client";

import { useTransition } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { ProjectStatus } from "@prisma/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PROJECT_STATUS_LABELS } from "@/lib/config";
import { updateProject } from "@/lib/actions/projects";
import { ProjectCategoryManager } from "@/components/projects/project-category-manager";

const projectEditFormSchema = z.object({
  name: z.string().min(1, "项目名称不能为空").max(200, "项目名称不能超过200个字符"),
  description: z.string().max(1000, "项目描述不能超过1000个字符").optional().nullable(),
  categoryId: z.string().min(1, "请选择项目类别"),
  status: z.nativeEnum(ProjectStatus),
});

type ProjectEditFormValues = z.infer<typeof projectEditFormSchema>;

type ProjectEditDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: {
    id: string;
    name: string;
    description: string | null;
    categoryId: string;
    status: ProjectStatus;
  };
  categories: Array<{ id: string; name: string }>;
  onSuccess?: () => void;
};

export function ProjectEditDialog({
  open,
  onOpenChange,
  project,
  categories,
  onSuccess,
}: ProjectEditDialogProps) {
  const [isPending, startTransition] = useTransition();

  const form = useForm<ProjectEditFormValues>({
    resolver: zodResolver(projectEditFormSchema),
    defaultValues: {
      name: project.name,
      description: project.description || "",
      categoryId: project.categoryId,
      status: project.status,
    },
  });

  // 当项目数据变化时，更新表单默认值
  if (project.id && (
    form.getValues('name') !== project.name ||
    form.getValues('description') !== (project.description || '') ||
    form.getValues('categoryId') !== project.categoryId ||
    form.getValues('status') !== project.status
  )) {
    form.reset({
      name: project.name,
      description: project.description || "",
      categoryId: project.categoryId,
      status: project.status,
    });
  }

  async function onSubmit(data: ProjectEditFormValues) {
    startTransition(async () => {
      const result = await updateProject({
        id: project.id,
        name: data.name,
        description: data.description || undefined,
        categoryId: data.categoryId, // 更新类别ID
        status: data.status,
      });

      toast[result.success ? "success" : "error"](result.message);

      if (result.success) {
        onOpenChange(false);
        onSuccess?.();
      }
    });
  }

  const statusItems = PROJECT_STATUS_LABELS;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>编辑项目信息</DialogTitle>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>项目名称 *</FormLabel>
                <FormControl>
                  <Input placeholder="请输入项目名称" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>项目描述</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="请输入项目描述"
                    {...field}
                    value={field.value || ""}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="categoryId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>项目类别 *</FormLabel>
                <div className="flex gap-2">
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
                  >
                    <FormControl>
                      <SelectTrigger className="flex-1">
                        <SelectValue placeholder="选择项目类别" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {categories.map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <ProjectCategoryManager onCategoryCreated={() => {
                    // 通知父组件刷新类别列表
                    window.location.reload();
                  }} />
                </div>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>项目状态</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  value={field.value}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="选择项目状态" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {Object.entries(statusItems).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="flex justify-end space-x-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              取消
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "保存中..." : "保存"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}