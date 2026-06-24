"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createSupplier,
  updateSupplier,
  type getSuppliers,
} from "@/lib/actions/suppliers";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type SupplierRow = Awaited<ReturnType<typeof getSuppliers>>[number];

type SupplierManagerProps = {
  suppliers: SupplierRow[];
  canManage: boolean;
};

export function SupplierManager({ suppliers, canManage }: SupplierManagerProps) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierRow | null>(null);
  const [query, setQuery] = useState("");
  const [isPending, startTransition] = useTransition();

  const filteredSuppliers = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return suppliers;
    return suppliers.filter((supplier) =>
      [
        supplier.name,
        supplier.contactName,
        supplier.phone,
        supplier.companyEntity,
      ]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(keyword)),
    );
  }, [query, suppliers]);

  async function handleCreate(formData: FormData) {
    startTransition(async () => {
      const result = await createSupplier(formDataToSupplierInput(formData));
      toast[result.success ? "success" : "error"](result.message);
      if (result.success) setOpen(false);
    });
  }

  async function handleUpdate(formData: FormData) {
    if (!editing) return;
    startTransition(async () => {
      const result = await updateSupplier({
        id: editing.id,
        ...formDataToSupplierInput(formData),
      });
      toast[result.success ? "success" : "error"](result.message);
      if (result.success) setEditing(null);
    });
  }

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜索公司全称、联系人、电话、公司主体"
          className="sm:max-w-sm"
        />
        {canManage ? (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button />}>新建供应商</DialogTrigger>
            <DialogContent className="sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>新建供应商</DialogTitle>
              </DialogHeader>
              <SupplierForm action={handleCreate} isPending={isPending} />
            </DialogContent>
          </Dialog>
        ) : null}
      </div>

      <Card>
        <CardContent className="overflow-x-auto pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>公司全称</TableHead>
                <TableHead>公司主体</TableHead>
                <TableHead>联系人</TableHead>
                <TableHead>电话</TableHead>
                <TableHead>地址</TableHead>
                <TableHead>银行账户名</TableHead>
                <TableHead>银行账号</TableHead>
                <TableHead>开户行</TableHead>
                <TableHead>更新时间</TableHead>
                {canManage ? <TableHead className="text-right">操作</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredSuppliers.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={canManage ? 10 : 9}
                    className="text-center text-muted-foreground"
                  >
                    暂无供应商
                  </TableCell>
                </TableRow>
              ) : (
                filteredSuppliers.map((supplier) => (
                  <TableRow key={supplier.id}>
                    <TableCell className="font-medium">{supplier.name}</TableCell>
                    <TableCell>{supplier.companyEntity ?? "-"}</TableCell>
                    <TableCell>{supplier.contactName ?? "-"}</TableCell>
                    <TableCell>{supplier.phone ?? "-"}</TableCell>
                    <TableCell className="max-w-[18rem] whitespace-normal break-words">
                      {supplier.address ?? "-"}
                    </TableCell>
                    <TableCell>{supplier.bankAccountName ?? "-"}</TableCell>
                    <TableCell>{supplier.bankAccountNumber ?? "-"}</TableCell>
                    <TableCell className="max-w-[16rem] whitespace-normal break-words">
                      {supplier.bankName ?? "-"}
                    </TableCell>
                    <TableCell>{supplier.updatedAt.toLocaleDateString("zh-CN")}</TableCell>
                    {canManage ? (
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setEditing(supplier)}
                        >
                          编辑
                        </Button>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!editing} onOpenChange={(value) => !value && setEditing(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>编辑供应商</DialogTitle>
          </DialogHeader>
          {editing ? (
            <SupplierForm
              action={handleUpdate}
              isPending={isPending}
              supplier={editing}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SupplierForm({
  action,
  isPending,
  supplier,
}: {
  action: (formData: FormData) => void;
  isPending: boolean;
  supplier?: SupplierRow;
}) {
  return (
    <form action={action} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor={supplier ? "edit-supplier-name" : "supplier-name"}>
          公司全称
        </Label>
        <Input
          id={supplier ? "edit-supplier-name" : "supplier-name"}
          name="name"
          defaultValue={supplier?.name ?? ""}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={supplier ? "edit-companyEntity" : "companyEntity"}>
          公司主体
        </Label>
        <Input
          id={supplier ? "edit-companyEntity" : "companyEntity"}
          name="companyEntity"
          defaultValue={supplier?.companyEntity ?? ""}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={supplier ? "edit-contactName" : "contactName"}>联系人</Label>
          <Input
            id={supplier ? "edit-contactName" : "contactName"}
            name="contactName"
            defaultValue={supplier?.contactName ?? ""}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={supplier ? "edit-phone" : "phone"}>电话</Label>
          <Input
            id={supplier ? "edit-phone" : "phone"}
            name="phone"
            defaultValue={supplier?.phone ?? ""}
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor={supplier ? "edit-address" : "address"}>地址</Label>
        <Input
          id={supplier ? "edit-address" : "address"}
          name="address"
          defaultValue={supplier?.address ?? ""}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor={supplier ? "edit-bankAccountName" : "bankAccountName"}>
            银行账户名
          </Label>
          <Input
            id={supplier ? "edit-bankAccountName" : "bankAccountName"}
            name="bankAccountName"
            defaultValue={supplier?.bankAccountName ?? ""}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={supplier ? "edit-bankAccountNumber" : "bankAccountNumber"}>
            银行账号
          </Label>
          <Input
            id={supplier ? "edit-bankAccountNumber" : "bankAccountNumber"}
            name="bankAccountNumber"
            defaultValue={supplier?.bankAccountNumber ?? ""}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={supplier ? "edit-bankName" : "bankName"}>开户行</Label>
          <Input
            id={supplier ? "edit-bankName" : "bankName"}
            name="bankName"
            defaultValue={supplier?.bankName ?? ""}
          />
        </div>
      </div>
      <Button type="submit" disabled={isPending} className="w-full">
        {supplier ? "保存" : "创建"}
      </Button>
    </form>
  );
}

function formDataToSupplierInput(formData: FormData) {
  return {
    name: String(formData.get("name") ?? ""),
    bankAccountName: String(formData.get("bankAccountName") ?? "") || undefined,
    bankAccountNumber: String(formData.get("bankAccountNumber") ?? "") || undefined,
    bankName: String(formData.get("bankName") ?? "") || undefined,
    address: String(formData.get("address") ?? "") || undefined,
    contactName: String(formData.get("contactName") ?? "") || undefined,
    phone: String(formData.get("phone") ?? "") || undefined,
    companyEntity: String(formData.get("companyEntity") ?? "") || undefined,
  };
}
