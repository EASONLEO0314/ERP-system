"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { PlusCircle } from "lucide-react";
import { toast } from "sonner";
import { quickCreateProject } from "@/lib/actions/projects";
import { buildSelectItems, setSelectValue } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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

type CategoryOption = { id: string; name: string; templateKey: string };
type LeaderOption = { id: string; name: string; username: string };
type CustomerOption = { id: string; name: string };

type QuickCreateProjectDialogProps = {
  categories: CategoryOption[];
  leaders: LeaderOption[];
  customers: CustomerOption[];
};

export function QuickCreateProjectDialog({
  categories,
  leaders,
  customers,
}: QuickCreateProjectDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [leaderId, setLeaderId] = useState("none");
  const [customerId, setCustomerId] = useState("none");
  const [description, setDescription] = useState("");

  const categoryItems = useMemo(
    () => buildSelectItems(categories.map((category) => [category.id, category.name])),
    [categories],
  );
  const leaderItems = useMemo(
    () =>
      buildSelectItems([
        ["none", "默认当前创建人"] as [string, string],
        ...leaders.map((leader) => [leader.id, leader.name] as [string, string]),
      ]),
    [leaders],
  );
  const customerItems = useMemo(
    () =>
      buildSelectItems([
        ["none", "不关联客户"] as [string, string],
        ...customers.map((customer) => [customer.id, customer.name] as [string, string]),
      ]),
    [customers],
  );

  const selectedCategory = categories.find((category) => category.id === categoryId);
  const showCustomer = selectedCategory?.templateKey === "BUSINESS" && customers.length > 0;

  function resetForm() {
    setName("");
    setCategoryId("");
    setLeaderId("none");
    setCustomerId("none");
    setDescription("");
  }

  function handleSubmit() {
    startTransition(async () => {
      const result = await quickCreateProject({
        name,
        categoryId,
        leaderId: leaderId === "none" ? null : leaderId,
        customerId: customerId === "none" ? null : customerId,
        description,
      });

      toast[result.success ? "success" : "error"](result.message);
      if (result.success) {
        setOpen(false);
        resetForm();
        router.refresh();
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) resetForm();
      }}
    >
      <DialogTrigger render={<Button size="sm" className="h-8 gap-1" />}>
        <PlusCircle className="h-3.5 w-3.5" />
        <span>添加项目</span>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>新建项目</DialogTitle>
          <DialogDescription>
            先创建项目壳子，成员、阶段、计划等详细信息可在项目详情中继续完善。
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>项目名称 *</Label>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="请输入项目名称"
            />
          </div>

          <div className="space-y-1.5">
            <Label>项目类型 *</Label>
            <Select
              value={categoryId}
              items={categoryItems}
              onValueChange={setSelectValue(setCategoryId)}
            >
              <SelectTrigger className="w-full">
                <LabeledSelectValue items={categoryItems} placeholder="选择项目类型" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>项目负责人</Label>
            <Select value={leaderId} items={leaderItems} onValueChange={setSelectValue(setLeaderId)}>
              <SelectTrigger className="w-full">
                <LabeledSelectValue items={leaderItems} placeholder="默认当前创建人" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">默认当前创建人</SelectItem>
                {leaders.map((leader) => (
                  <SelectItem key={leader.id} value={leader.id}>
                    {leader.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {showCustomer ? (
            <div className="space-y-1.5">
              <Label>客户</Label>
              <Select
                value={customerId}
                items={customerItems}
                onValueChange={setSelectValue(setCustomerId)}
              >
                <SelectTrigger className="w-full">
                  <LabeledSelectValue items={customerItems} placeholder="不关联客户" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">不关联客户</SelectItem>
                  {customers.map((customer) => (
                    <SelectItem key={customer.id} value={customer.id}>
                      {customer.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label>备注</Label>
            <Textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="可选，后续可在项目编辑中补充"
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" disabled={isPending} onClick={() => setOpen(false)}>
            取消
          </Button>
          <Button
            type="button"
            disabled={isPending || !name.trim() || !categoryId}
            onClick={handleSubmit}
          >
            {isPending ? "创建中..." : "创建项目"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
