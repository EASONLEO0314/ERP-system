"use client";

import { useState, useTransition } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DepartmentManagementTable } from "./department-management-table";
import { createDepartment } from "@/lib/actions/departments";

const NO_PARENT_VALUE = "__none__";

const departmentFormSchema = z.object({
  name: z.string().min(1, "部门名称不能为空").max(100, "部门名称不能超过100个字符"),
  parentId: z.string().optional().nullable(),
});

type DepartmentFormValues = z.infer<typeof departmentFormSchema>;

type DepartmentManagementProps = {
  initialDepartments: Awaited<
    ReturnType<typeof import("@/lib/actions/departments").getAllDepartments>
  >;
};

type DepartmentTreeNode = {
  id: string;
  name: string;
  parentId: string | null;
  children: DepartmentTreeNode[];
};

function buildDepartmentTree(
  depts: { id: string; name: string; parentId: string | null }[],
): DepartmentTreeNode[] {
  const map = new Map<string, DepartmentTreeNode>();
  const roots: DepartmentTreeNode[] = [];

  depts.forEach((dept) => {
    map.set(dept.id, { ...dept, children: [] });
  });

  depts.forEach((dept) => {
    const node = map.get(dept.id);
    if (!node) return;

    if (!dept.parentId) {
      roots.push(node);
      return;
    }

    const parent = map.get(dept.parentId);
    if (parent) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  });

  return roots;
}

function renderTreeOptions(
  nodes: DepartmentTreeNode[],
  currentId: string | null,
  level = 0,
): JSX.Element[] {
  return nodes.flatMap((node) => {
    if (node.id === currentId) {
      return [];
    }

    return [
      <SelectItem key={node.id} value={node.id}>
        <span style={{ marginLeft: `${level * 16}px` }}>{node.name}</span>
      </SelectItem>,
      ...renderTreeOptions(node.children, currentId, level + 1),
    ];
  });
}

export function DepartmentManagement({
  initialDepartments,
}: DepartmentManagementProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [isPending, startTransition] = useTransition();
  const departmentTree = buildDepartmentTree(
    initialDepartments.map((department) => ({
      id: department.id,
      name: department.name,
      parentId: department.parentId,
    })),
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Dialog open={isCreating} onOpenChange={setIsCreating}>
          <DialogTrigger render={<Button />}>新增部门</DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>新增部门</DialogTitle>
            </DialogHeader>
            <DepartmentForm
              departmentTree={departmentTree}
              isPending={isPending}
              startTransition={startTransition}
              setIsCreating={setIsCreating}
            />
          </DialogContent>
        </Dialog>
      </div>

      <DepartmentManagementTable departments={initialDepartments} />
    </div>
  );
}

type DepartmentFormProps = {
  departmentTree: DepartmentTreeNode[];
  isPending: boolean;
  startTransition: (callback: () => void) => void;
  setIsCreating: (open: boolean) => void;
};

function DepartmentForm({
  departmentTree,
  isPending,
  startTransition,
  setIsCreating,
}: DepartmentFormProps) {
  const form = useForm<DepartmentFormValues>({
    resolver: zodResolver(departmentFormSchema),
    defaultValues: {
      name: "",
      parentId: null,
    },
  });

  async function onSubmit(data: DepartmentFormValues) {
    startTransition(async () => {
      const result = await createDepartment({
        name: data.name,
        parentId: data.parentId || null,
      });

      toast[result.success ? "success" : "error"](result.message);

      if (result.success) {
        setIsCreating(false);
        form.reset();
      }
    });
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>部门名称 *</FormLabel>
              <FormControl>
                <Input placeholder="请输入部门名称" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="parentId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>上级部门</FormLabel>
              <Select
                onValueChange={(value) => {
                  field.onChange(value === NO_PARENT_VALUE ? null : value);
                }}
                value={field.value || NO_PARENT_VALUE}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="选择上级部门（可选）" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value={NO_PARENT_VALUE}>无上级部门</SelectItem>
                  {renderTreeOptions(departmentTree, null)}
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
            onClick={() => setIsCreating(false)}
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
  );
}
