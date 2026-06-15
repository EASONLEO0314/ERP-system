"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  assignReportToProject,
  removeReportFromProject,
  updateDirectReport,
  type DirectReportRow,
} from "@/lib/actions/team";
import { Badge } from "@/components/ui/badge";
import { getProjectColorStyle } from "@/lib/project-colors";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Search } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  LabeledSelectValue,
  SelectValue,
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
  const [searchQuery, setSearchQuery] = useState("");
  const [groupBy, setGroupBy] = useState<"none" | "department" | "fillStatus">("none");
  const [sortBy, setSortBy] = useState<"name-asc" | "name-desc" | "hours-asc" | "hours-desc" | "status">("name-asc");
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

  const filteredReports = useMemo(() => {
    if (!searchQuery) return reports;
    const q = searchQuery.toLowerCase();
    return reports.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.departmentName ?? "").toLowerCase().includes(q) ||
        r.projects.some((p) => p.name.toLowerCase().includes(q)),
    );
  }, [reports, searchQuery]);

  const sortedReports = useMemo(() => {
    const arr = [...filteredReports];
    switch (sortBy) {
      case "name-asc":
        arr.sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
        break;
      case "name-desc":
        arr.sort((a, b) => b.name.localeCompare(a.name, "zh-CN"));
        break;
      case "hours-asc":
        arr.sort((a, b) => a.weekHours - b.weekHours);
        break;
      case "hours-desc":
        arr.sort((a, b) => b.weekHours - a.weekHours);
        break;
      case "status": {
        const order = { none: 0, partial: 1, complete: 2 } as const;
        arr.sort((a, b) => order[b.weekFillStatus] - order[a.weekFillStatus]);
        break;
      }
    }
    return arr;
  }, [filteredReports, sortBy]);

  const groupedReports = useMemo(() => {
    if (groupBy === "none") return null;
    const map = new Map<string, DirectReportRow[]>();
    for (const r of sortedReports) {
      const key =
        groupBy === "department"
          ? r.departmentName || "未分配部门"
          : FILL_STATUS_LABELS[r.weekFillStatus];
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(r);
    }
    return Array.from(map.entries());
  }, [sortedReports, groupBy]);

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
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="搜索姓名、部门、项目..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 w-full"
          />
        </div>
        <Select
          value={groupBy}
          onValueChange={(v) => v && setGroupBy(v as typeof groupBy)}
        >
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="分组方式" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">不分组</SelectItem>
            <SelectItem value="department">按部门分组</SelectItem>
            <SelectItem value="fillStatus">按填报状态分组</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={sortBy}
          onValueChange={(v) => v && setSortBy(v as typeof sortBy)}
        >
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="排序方式" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="name-asc">姓名升序</SelectItem>
            <SelectItem value="name-desc">姓名降序</SelectItem>
            <SelectItem value="hours-asc">本周工时升序</SelectItem>
            <SelectItem value="hours-desc">本周工时降序</SelectItem>
            <SelectItem value="status">填报状态排序</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {sortedReports.length === 0 ? (
        <div className="p-6 text-center text-sm text-muted-foreground">
          没有找到匹配的记录
        </div>
      ) : groupedReports ? (
        <div className="space-y-6">
          {groupedReports.map(([groupName, items]) => (
            <div key={groupName}>
              <h3 className="text-base font-semibold mb-2 flex items-center gap-2">
                {groupName}
                <Badge variant="secondary">{items.length}</Badge>
              </h3>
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
                    {items.map((report) => (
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
                                <span
                                  key={p.id}
                                  className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium"
                                  style={getProjectColorStyle(p.name)}
                                >
                                  {p.name}
                                  <span className="ml-1 opacity-70">({p.projectRole})</span>
                                </span>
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
                          <Button size="sm" variant="outline" onClick={() => openEdit(report)}>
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
            </div>
          ))}
        </div>
      ) : (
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
            {sortedReports.map((report) => (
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
                        <span
                          key={p.id}
                          className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium"
                          style={getProjectColorStyle(p.name)}
                        >
                          {p.name}
                          <span className="ml-1 opacity-70">({p.projectRole})</span>
                        </span>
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
      )}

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
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium"
                        style={getProjectColorStyle(p.name)}
                      >
                        {p.name}
                        <button
                          type="button"
                          className="ml-0.5 hover:opacity-70"
                          onClick={() => handleRemoveProject(assigning.id, p.id)}
                          disabled={isPending}
                        >
                          ×
                        </button>
                      </span>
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
