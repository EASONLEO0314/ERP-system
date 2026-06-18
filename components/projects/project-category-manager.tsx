"use client";

import { useState, useTransition } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { PlusCircle } from "lucide-react";
import { ProjectCategory } from "@prisma/client";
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
import { createProjectCategory } from "@/lib/actions/project-categories";
import { ProjectCategoryBusinessRuleConfig } from "@/components/categories/project-category-business-rule-config";

const categoryFormSchema = z.object({
  name: z.string().min(1, "请输入类别名称").max(100, "类别名称不能超过100个字符"),
});

type CategoryFormValues = z.infer<typeof categoryFormSchema>;

type ProjectCategoryManagerProps = {
  category?: ProjectCategory;
  onCategoryCreated?: () => void;
};

export function ProjectCategoryManager({
  category,
  onCategoryCreated,
}: ProjectCategoryManagerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: {
      name: "",
    },
  });

  if (category) {
    return (
      <ProjectCategoryBusinessRuleConfig
        category={category}
        onRuleSaved={onCategoryCreated}
      />
    );
  }

  async function onSubmit(data: CategoryFormValues) {
    startTransition(async () => {
      const result = await createProjectCategory({
        name: data.name,
        templateKey: "DEFAULT",
      });

      toast[result.success ? "success" : "error"](result.message);

      if (result.success) {
        setIsOpen(false);
        form.reset();
        onCategoryCreated?.();
      }
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" className="h-8 gap-1" />}>
        <PlusCircle className="h-3.5 w-3.5" />
        <span>新增类别</span>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>新增项目类别</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>类别名称 *</FormLabel>
                  <FormControl>
                    <Input placeholder="请输入类别名称" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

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
      </DialogContent>
    </Dialog>
  );
}
