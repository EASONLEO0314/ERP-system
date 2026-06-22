"use client";

import { useState, useTransition } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Department } from "@prisma/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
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
import { updateDepartment } from "@/lib/actions/departments";

const NO_PARENT_VALUE = "__none__";

const departmentFormSchema = z.object({
  name: z.string().min(1, "部门名称不能为空").max(100, "部门名称不能超过100个字符"),
  parentId: z.string().optional().nullable(),
});

type DepartmentFormValues = z.infer<typeof departmentFormSchema>;

type DepartmentTree = {
  id: string;
  name: string;
  parentId: string | null;
  children: DepartmentTree[];
};

type DepartmentEditDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  department: Department | null;
  departments: { id: string; name: string; parentId: string | null }[];
  onSuccess?: () => void;
};

// 将扁平数组转换为树形结构
const buildDepartmentTree = (depts: { id: string; name: string; parentId: string | null }[]): DepartmentTree[] => {
  const map = new Map<string, DepartmentTree>();
  const roots: DepartmentTree[] = [];

  // 创建所有节点
  depts.forEach(dept => {
    map.set(dept.id, { ...dept, children: [] });
  });

  // 建立父子关系
  depts.forEach(dept => {
    const node = map.get(dept.id);
    if (node) {
      if (dept.parentId) {
        const parent = map.get(dept.parentId);
        if (parent) {
          parent.children.push(node);
        } else {
          roots.push(node); // 如果找不到父节点，将其视为根节点
        }
      } else {
        roots.push(node);
      }
    }
  });

  return roots;
};

// 递归渲染树形选择项
const renderTreeOptions = (nodes: DepartmentTree[], currentId: string | null, level = 0): JSX.Element[] => {
  return nodes.flatMap(node => {
    const isCurrentNode = node.id === currentId;

    // 如果当前节点是要编辑的节点或其后代，则不显示（避免循环引用）
    if (isCurrentNode) {
      return []; // 不渲染当前节点及其子节点
    }

    return [
      <SelectItem key={node.id} value={node.id}>
        <span style={{ marginLeft: `${level * 16}px` }}>
          {node.name}
        </span>
      </SelectItem>,
      ...renderTreeOptions(node.children, currentId, level + 1)
    ];
  });
};

export function DepartmentEditDialog({
  open,
  onOpenChange,
  department,
  departments,
  onSuccess,
}: DepartmentEditDialogProps) {
  const [isPending, startTransition] = useTransition();
  const [initialValues, setInitialValues] = useState<DepartmentFormValues | null>(null);

  const form = useForm<DepartmentFormValues>({
    resolver: zodResolver(departmentFormSchema),
    defaultValues: {
      name: "",
      parentId: null,
    },
  });

  // 当部门数据变化时，更新表单默认值
  if (department && initialValues?.name !== department.name) {
    const values: DepartmentFormValues = {
      name: department.name,
      parentId: department.parentId || null,
    };
    setInitialValues(values);
    form.reset(values);
  }

  async function onSubmit(data: DepartmentFormValues) {
    if (!department) return;

    startTransition(async () => {
      const result = await updateDepartment({
        id: department.id,
        name: data.name,
        parentId: data.parentId === NO_PARENT_VALUE ? null : data.parentId || null,
      });

      toast[result.success ? "success" : "error"](result.message);

      if (result.success) {
        onOpenChange(false);
        onSuccess?.();
      }
    });
  }

  // 过滤掉当前编辑部门及其子部门，避免形成循环引用
  const filteredDepartments = departments.filter(parent => {
    if (!department) return true;
    // 不能选择自己作为父部门
    if (parent.id === department.id) return false;

    // 递归检查是否是子部门，避免循环引用
    const isChild = (deptId: string, targetId: string): boolean => {
      const dept = departments.find(d => d.id === deptId);
      if (!dept || !dept.parentId) return false;
      if (dept.parentId === targetId) return true;
      return isChild(dept.parentId, targetId);
    };

    return !isChild(parent.id, department.id);
  });

  // 构建树形结构用于选择上级部门
  const departmentTree = buildDepartmentTree(filteredDepartments);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>编辑部门信息</DialogTitle>
        </DialogHeader>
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
                      {renderTreeOptions(departmentTree, department?.id ?? null)}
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
        </Form>
      </DialogContent>
    </Dialog>
  );
}
