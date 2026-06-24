"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { SystemRole } from "@prisma/client";
import { toast } from "sonner";
import {
  createCustomer,
  updateCustomer,
  type getCustomerDetail,
  type getCustomers,
} from "@/lib/actions/customers";
import { PROJECT_STATUS_LABELS } from "@/lib/config";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  LabeledSelectValue,
  SelectTrigger,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { buildSelectItems, mergeSelectItems, setSelectValue } from "@/lib/utils";

type CustomerRow = Awaited<ReturnType<typeof getCustomers>>[number];
type CustomerDetail = Awaited<ReturnType<typeof getCustomerDetail>>;

type CustomerListProps = {
  customers: CustomerRow[];
  salesUsers: Array<{ id: string; name: string }>;
  systemRole: SystemRole;
  userId: string;
};

export function CustomerList({
  customers,
  salesUsers,
  systemRole,
  userId,
}: CustomerListProps) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerRow | null>(null);
  const [ownerId, setOwnerId] = useState<string>("none");
  const [isPending, startTransition] = useTransition();

  const canCreate =
    systemRole === SystemRole.SUPER_ADMIN || systemRole === SystemRole.SALES;
  const ownerItems = mergeSelectItems(
    { none: "未指定" },
    buildSelectItems(salesUsers.map((u) => [u.id, u.name] as [string, string])),
  );

  function openEdit(customer: CustomerRow) {
    setEditing(customer);
    setOwnerId(customer.ownerId ?? "none");
  }

  async function handleCreate(formData: FormData) {
    startTransition(async () => {
      const result = await createCustomer({
        name: String(formData.get("name") ?? ""),
        contactName: String(formData.get("contactName") ?? "") || undefined,
        invoiceTitle: String(formData.get("invoiceTitle") ?? "") || undefined,
        invoiceAccount: String(formData.get("invoiceAccount") ?? "") || undefined,
        invoiceBank: String(formData.get("invoiceBank") ?? "") || undefined,
        taxId: String(formData.get("taxId") ?? "") || undefined,
        address: String(formData.get("address") ?? "") || undefined,
        phone: String(formData.get("phone") ?? "") || undefined,
        ownerId: systemRole === SystemRole.SUPER_ADMIN && ownerId !== "none" ? ownerId : undefined,
      });
      toast[result.success ? "success" : "error"](result.message);
      if (result.success) setOpen(false);
    });
  }

  async function handleUpdate(formData: FormData) {
    if (!editing) return;
    startTransition(async () => {
      const result = await updateCustomer({
        id: editing.id,
        name: String(formData.get("name") ?? ""),
        contactName: String(formData.get("contactName") ?? "") || undefined,
        invoiceTitle: String(formData.get("invoiceTitle") ?? "") || undefined,
        invoiceAccount: String(formData.get("invoiceAccount") ?? "") || undefined,
        invoiceBank: String(formData.get("invoiceBank") ?? "") || undefined,
        taxId: String(formData.get("taxId") ?? "") || undefined,
        address: String(formData.get("address") ?? "") || undefined,
        phone: String(formData.get("phone") ?? "") || undefined,
        ownerId:
          systemRole === SystemRole.SUPER_ADMIN
            ? ownerId !== "none"
              ? ownerId
              : null
            : editing.ownerId,
      });
      toast[result.success ? "success" : "error"](result.message);
      if (result.success) setEditing(null);
    });
  }

  return (
    <div className="space-y-4 p-4 sm:p-6">
      {canCreate ? (
        <div className="flex justify-end gap-2">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button />}>
              新建客户
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>新建客户</DialogTitle>
              </DialogHeader>
              <form action={handleCreate} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">公司全称</Label>
                  <Input id="name" name="name" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="taxId">社会信用代码</Label>
                  <Input id="taxId" name="taxId" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="address">地址</Label>
                  <Input id="address" name="address" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contactName">联系人</Label>
                  <Input id="contactName" name="contactName" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">电话</Label>
                  <Input id="phone" name="phone" />
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="invoiceTitle">开票户名</Label>
                    <Input id="invoiceTitle" name="invoiceTitle" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="invoiceAccount">开票账号</Label>
                    <Input id="invoiceAccount" name="invoiceAccount" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="invoiceBank">开票开户行</Label>
                    <Input id="invoiceBank" name="invoiceBank" />
                  </div>
                </div>
                {systemRole === SystemRole.SUPER_ADMIN ? (
                  <div className="space-y-2">
                    <Label>负责人（销售）</Label>
                    <Select
                      value={ownerId}
                      items={ownerItems}
                      onValueChange={setSelectValue(setOwnerId)}
                    >
                      <SelectTrigger>
                        <LabeledSelectValue items={ownerItems} placeholder="选择负责人" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">未指定</SelectItem>
                        {salesUsers.map((u) => (
                          <SelectItem key={u.id} value={u.id}>
                            {u.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}
                <Button type="submit" disabled={isPending} className="w-full">
                  创建
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      ) : null}

      <Card>
        <CardContent className="overflow-x-auto pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>公司全称</TableHead>
                <TableHead>社会信用代码</TableHead>
                <TableHead>联系人</TableHead>
                <TableHead>电话</TableHead>
                <TableHead>地址</TableHead>
                <TableHead>项目数</TableHead>
                <TableHead className="text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground">
                    暂无客户
                  </TableCell>
                </TableRow>
              ) : (
                customers.map((customer) => (
                  <TableRow key={customer.id}>
                    <TableCell>
                      <Link
                        href={`/customers/${customer.id}`}
                        className="font-medium hover:underline"
                      >
                        {customer.name}
                      </Link>
                    </TableCell>
                    <TableCell>{customer.taxId ?? "-"}</TableCell>
                    <TableCell>{customer.contactName ?? "-"}</TableCell>
                    <TableCell>{customer.phone ?? customer.contactInfo ?? "-"}</TableCell>
                    <TableCell className="max-w-[18rem] whitespace-normal break-words">
                      {customer.address ?? "-"}
                    </TableCell>
                    <TableCell>{customer._count.Project}</TableCell>
                    <TableCell className="space-x-2 text-right">
                      <Link
                        href={`/customers/${customer.id}`}
                        className={buttonVariants({ size: "sm", variant: "outline" })}
                      >
                        详情
                      </Link>
                      {(systemRole === SystemRole.SUPER_ADMIN ||
                        customer.ownerId === userId) ? (
                        <Button size="sm" variant="outline" onClick={() => openEdit(customer)}>
                          编辑
                        </Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!editing} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>编辑客户</DialogTitle>
          </DialogHeader>
          {editing ? (
            <form action={handleUpdate} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit-name">公司全称</Label>
                <Input id="edit-name" name="name" defaultValue={editing.name} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-taxId">社会信用代码</Label>
                <Input
                  id="edit-taxId"
                  name="taxId"
                  defaultValue={editing.taxId ?? ""}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-address">地址</Label>
                <Input
                  id="edit-address"
                  name="address"
                  defaultValue={editing.address ?? ""}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-contactName">联系人</Label>
                <Input
                  id="edit-contactName"
                  name="contactName"
                  defaultValue={editing.contactName ?? ""}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-phone">电话</Label>
                <Input
                  id="edit-phone"
                  name="phone"
                  defaultValue={editing.phone ?? ""}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="edit-invoiceTitle">开票户名</Label>
                  <Input
                    id="edit-invoiceTitle"
                    name="invoiceTitle"
                    defaultValue={editing.invoiceTitle ?? ""}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-invoiceAccount">开票账号</Label>
                  <Input
                    id="edit-invoiceAccount"
                    name="invoiceAccount"
                    defaultValue={editing.invoiceAccount ?? ""}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-invoiceBank">开票开户行</Label>
                  <Input
                    id="edit-invoiceBank"
                    name="invoiceBank"
                    defaultValue={editing.invoiceBank ?? ""}
                  />
                </div>
              </div>
              {systemRole === SystemRole.SUPER_ADMIN ? (
                <div className="space-y-2">
                  <Label>负责人（销售）</Label>
                  <Select
                    value={ownerId}
                    items={ownerItems}
                    onValueChange={setSelectValue(setOwnerId)}
                  >
                    <SelectTrigger>
                      <LabeledSelectValue items={ownerItems} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">未指定</SelectItem>
                      {salesUsers.map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          {u.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null}
              <Button type="submit" disabled={isPending} className="w-full">
                保存
              </Button>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

type CustomerDetailViewProps = {
  customer: CustomerDetail;
  systemRole: SystemRole;
  userId: string;
};

export function CustomerDetailView({
  customer,
  systemRole,
  userId,
}: CustomerDetailViewProps) {
  const canEdit =
    systemRole === SystemRole.SUPER_ADMIN || customer.ownerId === userId;

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">客户信息</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="text-sm text-muted-foreground">公司全称</p>
            <p className="font-medium">{customer.name}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">社会信用代码</p>
            <p>{customer.taxId ?? "-"}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-sm text-muted-foreground">地址</p>
            <p className="whitespace-normal break-words">{customer.address ?? "-"}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">联系人</p>
            <p>{customer.contactName ?? "-"}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">电话</p>
            <p>{customer.phone ?? customer.contactInfo ?? "-"}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">开票户名</p>
            <p>{customer.invoiceTitle ?? "-"}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">开票账号</p>
            <p>{customer.invoiceAccount ?? "-"}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">开票开户行</p>
            <p>{customer.invoiceBank ?? "-"}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">负责人</p>
            <p>{customer.User?.name ?? "-"}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">更新时间</p>
            <p>{customer.updatedAt.toLocaleDateString("zh-CN")}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">关联项目（{customer.projects.length}）</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>项目名称</TableHead>
                <TableHead>编号</TableHead>
                <TableHead>分类</TableHead>
                <TableHead>负责人</TableHead>
                <TableHead>状态</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customer.projects.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground">
                    暂无关联项目
                  </TableCell>
                </TableRow>
              ) : (
                customer.projects.map((project) => (
                  <TableRow key={project.id}>
                    <TableCell>
                      <Link
                        href={`/projects/${project.id}`}
                        className="font-medium hover:underline"
                      >
                        {project.name}
                      </Link>
                    </TableCell>
                    <TableCell>{project.code ?? "-"}</TableCell>
                    <TableCell>{project.categoryName}</TableCell>
                    <TableCell>{project.leaderName}</TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {PROJECT_STATUS_LABELS[
                          project.status as keyof typeof PROJECT_STATUS_LABELS
                        ] ?? project.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {canEdit ? (
        <p className="text-sm text-muted-foreground">
          需要修改客户信息？请返回
          <Link href="/customers" className="mx-1 underline">
            客户列表
          </Link>
          进行编辑。
        </p>
      ) : null}
    </div>
  );
}
