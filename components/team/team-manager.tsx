"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  assignReportToProject,
  removeReportFromProject,
  updateDirectReport,
  type DirectReportRow,
} from "@/lib/actions/team";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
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

const FILL_STATUS_LABELS = {
  complete: "已完整填报",
  partial: "部分填报",
  none: "未填报",
} as const;

type TeamManagerProps = {
  reports: DirectReportRow[];
  projects: Array<{ id: string; name: string }>;
  departments: Array<{ id: string; name: string }>;
};

export function TeamManager({ reports, projects, departments }: TeamManagerProps) {
  const [editing, setEditing] = useState<DirectReportRow | null>(null);
  const [assigning, setAssigning] = useState<DirectReportRow | null>(null);
  const [editDepartmentId, setEditDepartmentId] = useState<string>("none");
  const [projectId, setProjectId] = useState("");
  const [isPending, startTransition] = useTransition();

  const projectItems = buildSelectItems(
    projects.map((p) => [p.id, p.name]),
  );

  const departmentItems = mergeSelectItems(
    { none: "未分配" },
    buildSelectItems(departments.map((d) => [d.id, d.name])),
  );

  async function handleUpdate(formData: FormData) {
    if (!editing) return;

    startTransition(async () => {
      const result = await updateDirectReport({
        id: editing.id,
        name: String(formData.get("name") ?? ""),
        departmentId: editDepartmentId === "none" ? null : editDepartmentId,
      });
      toast[result.success ? "success" : "error"](result.message);
      if (result.success) setEditing(null);
    });
  }

  async function handleAssignProject() {
    if (!assigning || !projectId) return;

    startTransition(async () => {
      const result = await assignReportToProject({
        userId: assigning.id,
        projectId,
      });
      toast[result.success ? "success" : "error"](result.message);
      if (result.success) {
        setProjectId("");
        setAssigning(null);
      }
    });
  }

  async function handleRemoveProject(userId: string, removeProjectId: string) {
    startTransition(async () => {
      const result = await removeReportFromProject({
        userId,
        projectId: removeProjectId,
      });
      toast[result.success ? "success" : "error"](result.message);
    });
  }

  function openEdit(report: DirectReportRow) {
    setEditing(report);
    setEditDepartmentId(report.departmentId ?? "none");
  }

  if (reports.length === 0) {
    return (
      <div className="p-6 text-sm text-muted-foreground">
        暂无团队成员。超级管理员可在此查看全部执行人与销售。
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="overflow-x-auto rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>姓名</TableHead>
              <TableHead>部门</TableHead>
              <TableHead>职级</TableHead>
              <TableHead>所属项目</TableHead>
              <TableHead>本周工时</TableHead>
              <TableHead>填报状态</TableHead>
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reports.map((report) => (
              <TableRow key={report.id}>
                <TableCell>{report.name}</TableCell>
                <TableCell>{report.departmentName ?? "-"}</TableCell>
                <TableCell>
                  {report.jobLevel ? `${report.jobLevel.code} · ${report.jobLevel.name}` : "-"}
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {report.projects.length > 0 ? (
                      report.projects.map((p) => (
                        <Badge key={p.id} variant="secondary" className="text-xs">
                          {p.name}
                          <span className="ml-1 text-muted-foreground">({p.projectRole})</span>
                        </Badge>
                      ))
                    ) : (
                      <span className="text-muted-foreground">未分配</span>
                    )}
                  </div>
                </TableCell>
                <TableCell>{report.weekHours} 小时</TableCell>
                <TableCell>
                  <Badge
                    variant={
                      report.weekFillStatus === "complete"
                        ? "default"
                        : report.weekFillStatus === "partial"
                          ? "outline"
                          : "secondary"
                    }
                  >
                    {FILL_STATUS_LABELS[report.weekFillStatus]}
                  </Badge>
                </TableCell>
                <TableCell className="space-x-2 text-right">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openEdit(report)}
                  >
                    编辑
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setAssigning(report);
                      setProjectId("");
                    }}
                  >
                    分配项目
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>编辑下属信息</DialogTitle>
          </DialogHeader>
          {editing ? (
            <form action={handleUpdate} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit-name">姓名</Label>
                <Input id="edit-name" name="name" defaultValue={editing.name} required />
              </div>
              <div className="space-y-2">
                <Label>部门</Label>
                <Select
                  value={editDepartmentId}
                  items={departmentItems}
                  onValueChange={setSelectValue(setEditDepartmentId)}
                >
                  <SelectTrigger className="w-full">
                    <LabeledSelectValue items={departmentItems} placeholder="选择部门" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">未分配</SelectItem>
                    {departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button type="submit" disabled={isPending}>
                保存
              </Button>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={!!assigning} onOpenChange={(open) => !open && setAssigning(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>为 {assigning?.name} 分配项目</DialogTitle>
          </DialogHeader>
          {assigning ? (
            <div className="space-y-4">
              {assigning.projects.length > 0 ? (
                <div className="space-y-2">
                  <Label>当前项目</Label>
                  <div className="flex flex-wrap gap-2">
                    {assigning.projects.map((p) => (
                      <Badge key={p.id} variant="outline" className="gap-1">
                        {p.name}
                        <button
                          type="button"
                          className="ml-1 text-muted-foreground hover:text-destructive"
                          onClick={() => handleRemoveProject(assigning.id, p.id)}
                          disabled={isPending}
                        >
                          ×
                        </button>
                      </Badge>
                    ))}
                  </div>
                </div>
              ) : null}
              <div className="space-y-2">
                <Label>添加项目</Label>
                <Select
                  value={projectId}
                  items={projectItems}
                  onValueChange={setSelectValue(setProjectId)}
                >
                  <SelectTrigger className="w-full">
                    <LabeledSelectValue items={projectItems} placeholder="选择项目" />
                  </SelectTrigger>
                  <SelectContent>
                    {projects
                      .filter((p) => !assigning.projects.some((ap) => ap.id === p.id))
                      .map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleAssignProject} disabled={isPending || !projectId}>
                添加
              </Button>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
