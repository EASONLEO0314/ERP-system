"use client";

import { useState } from "react";
import { Department } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DepartmentEditDialog } from "./department-edit-dialog";

type DepartmentManagementTableProps = {
  departments: Awaited<ReturnType<typeof import("@/lib/actions/departments").getAllDepartments>>;
};

export function DepartmentManagementTable({ departments }: DepartmentManagementTableProps) {
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  const handleEditClick = (department: Department) => {
    setEditingDepartment(department);
    setIsEditDialogOpen(true);
  };

  const handleDialogClose = () => {
    setIsEditDialogOpen(false);
    setEditingDepartment(null);
  };

  return (
    <div className="rounded-lg border bg-card shadow-sm overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>部门名称</TableHead>
            <TableHead>上级部门</TableHead>
            <TableHead>人数</TableHead>
            <TableHead>子部门数</TableHead>
            <TableHead>描述</TableHead>
            <TableHead className="text-right">操作</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {departments.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                暂无部门
              </TableCell>
            </TableRow>
          ) : (
            departments.map((dept) => (
              <TableRow key={dept.id}>
                <TableCell>
                  <div className="flex items-center">
                    <span>{dept.name}</span>
                  </div>
                </TableCell>
                <TableCell>
                  {dept.parent?.name || '-'}
                </TableCell>
                <TableCell>
                  <Badge variant="secondary">{dept.users.length}</Badge>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{dept.children.length}</Badge>
                </TableCell>
                <TableCell>
                  -
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleEditClick(dept)}
                  >
                    编辑
                  </Button>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      {editingDepartment && (
        <DepartmentEditDialog
          open={isEditDialogOpen}
          onOpenChange={(open) => {
            if (!open) {
              handleDialogClose();
            }
          }}
          department={editingDepartment}
          departments={departments.map(d => ({ id: d.id, name: d.name, parentId: d.parentId }))}
          onSuccess={() => {
            // 可能需要刷新数据
            console.log("Department updated successfully");
          }}
        />
      )}
    </div>
  );
}