"use client";

import { useState, useTransition } from "react";
import { SystemRole, UserStatus } from "@prisma/client";
import { toast } from "sonner";
import {
  createUser,
  deleteUser,
  resetUserPassword,
  syncUserProjects,
  toggleUserActive,
  updateUser,
} from "@/lib/actions/users";
import { ROLE_LABELS } from "@/lib/config";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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

type UserRow = {
  id: string;
  username: string;
  name: string;
  departmentId: string | null;
  departmentName: string | null;
  systemRole: SystemRole;
  role: SystemRole;
  jobLevelId: string | null;
  jobLevel: { id: string; code: string; name: string } | null;
  status: UserStatus;
  createdAt: Date;
  projects: Array<{ id: string; name: string }>;
};

type UserManagerProps = {
  users: UserRow[];
  departments: Array<{ id: string; name: string }>;
  jobLevels: Array<{ id: string; code: string; name: string }>;
  allProjects: Array<{ id: string; name: string }>;
};

export function UserManager({ users, departments, jobLevels, allProjects }: UserManagerProps) {
  const [open, setOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRow | null>(null);
  const [createRole, setCreateRole] = useState<SystemRole>(SystemRole.MEMBER);
  const [editRole, setEditRole] = useState<SystemRole>(SystemRole.MEMBER);
  const [createDepartmentId, setCreateDepartmentId] = useState<string>("none");
  const [editDepartmentId, setEditDepartmentId] = useState<string>("none");
  const [createJobLevelId, setCreateJobLevelId] = useState<string>("none");
  const [editJobLevelId, setEditJobLevelId] = useState<string>("none");
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();
  const roleItems = ROLE_LABELS;

  const departmentItems = mergeSelectItems(
    { none: "未分配" },
    buildSelectItems(departments.map((d) => [d.id, d.name])),
  );

  const jobLevelItems = mergeSelectItems(
    { none: "未设置" },
    buildSelectItems(jobLevels.map((j) => [j.id, `${j.code} · ${j.name}`])),
  );

  async function handleCreate(formData: FormData) {
    startTransition(async () => {
      const result = await createUser({
        username: String(formData.get("username") ?? ""),
        name: String(formData.get("name") ?? ""),
        departmentId: createDepartmentId !== "none" ? createDepartmentId : undefined,
        systemRole: createRole,
        jobLevelId: createJobLevelId !== "none" ? createJobLevelId : undefined,
        password: String(formData.get("password") ?? ""),
      });

      toast[result.success ? "success" : "error"](result.message);
      if (result.success) {
        setOpen(false);
        setCreateDepartmentId("none");
        setCreateJobLevelId("none");
      }
    });
  }

  async function handleUpdate(formData: FormData) {
    if (!editingUser) return;

    startTransition(async () => {
      const result = await updateUser({
        id: editingUser.id,
        name: String(formData.get("name") ?? ""),
        departmentId: editDepartmentId === "none" ? null : editDepartmentId,
        systemRole: editRole,
        jobLevelId: editJobLevelId === "none" ? null : editJobLevelId,
      });

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      const syncResult = await syncUserProjects({
        userId: editingUser.id,
        projectIds: selectedProjectIds,
      });

      toast[syncResult.success ? "success" : "error"](
        syncResult.success ? "用户已更新" : syncResult.message,
      );
      if (syncResult.success) {
        setEditingUser(null);
      }
    });
  }

  async function handleResetPassword(userId: string) {
    const password = window.prompt("请输入新密码（至少 6 位）");
    if (!password) return;

    startTransition(async () => {
      const result = await resetUserPassword({ id: userId, password });
      toast[result.success ? "success" : "error"](result.message);
    });
  }

  async function handleToggleActive(userId: string) {
    startTransition(async () => {
      const result = await toggleUserActive(userId);
      toast[result.success ? "success" : "error"](result.message);
    });
  }

  async function handleDeleteUser(target: UserRow) {
    const confirmed = window.confirm(
      `确定永久删除用户「${target.name}」（${target.username}）吗？\n其日报、项目成员关系将被一并删除，此操作不可恢复。`,
    );
    if (!confirmed) return;

    startTransition(async () => {
      const result = await deleteUser(target.id);
      toast[result.success ? "success" : "error"](result.message);
    });
  }

  function openEdit(user: UserRow) {
    setEditingUser(user);
    setEditRole(user.systemRole);
    setEditDepartmentId(user.departmentId ?? "none");
    setEditJobLevelId(user.jobLevelId ?? "none");
    setSelectedProjectIds(user.projects.map((p) => p.id));
  }

  function toggleProject(projectId: string) {
    setSelectedProjectIds((prev) =>
      prev.includes(projectId)
        ? prev.filter((id) => id !== projectId)
        : [...prev, projectId],
    );
  }

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="flex justify-end">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger className="inline-flex">
            <Button>新建用户</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>新建用户</DialogTitle>
            </DialogHeader>
            <form action={handleCreate} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="username">账号</Label>
                <Input id="username" name="username" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="name">姓名</Label>
                <Input id="name" name="name" required />
              </div>
              <div className="space-y-2">
                <Label>部门</Label>
                <Select
                  value={createDepartmentId}
                  items={departmentItems}
                  onValueChange={setSelectValue(setCreateDepartmentId)}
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
              <div className="space-y-2">
                <Label>职级</Label>
                <Select
                  value={createJobLevelId}
                  items={jobLevelItems}
                  onValueChange={setSelectValue(setCreateJobLevelId)}
                >
                  <SelectTrigger className="w-full">
                    <LabeledSelectValue items={jobLevelItems} placeholder="选择职级" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">未设置</SelectItem>
                    {jobLevels.map((j) => (
                      <SelectItem key={j.id} value={j.id}>
                        {j.code} · {j.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>系统角色</Label>
                <Select
                  value={createRole}
                  items={roleItems}
                  onValueChange={(value) => value && setCreateRole(value as SystemRole)}
                >
                  <SelectTrigger className="w-full">
                    <LabeledSelectValue items={roleItems} placeholder="选择角色" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(ROLE_LABELS).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">初始密码</Label>
                <Input id="password" name="password" type="password" required />
              </div>
              <Button type="submit" disabled={isPending}>
                创建
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="overflow-x-auto rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>账号</TableHead>
              <TableHead>姓名</TableHead>
              <TableHead>部门</TableHead>
              <TableHead>职级</TableHead>
              <TableHead>项目</TableHead>
              <TableHead>系统角色</TableHead>
              <TableHead>状态</TableHead>
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => (
              <TableRow key={user.id}>
                <TableCell>{user.username}</TableCell>
                <TableCell>{user.name}</TableCell>
                <TableCell>{user.departmentName ?? "-"}</TableCell>
                <TableCell>
                  {user.jobLevel ? `${user.jobLevel.code} · ${user.jobLevel.name}` : "-"}
                </TableCell>
                <TableCell>
                  <div className="flex max-w-[200px] flex-wrap gap-1">
                    {user.projects.length > 0 ? (
                      user.projects.map((p) => (
                        <Badge key={p.id} variant="secondary" className="text-xs">
                          {p.name}
                        </Badge>
                      ))
                    ) : (
                      "-"
                    )}
                  </div>
                </TableCell>
                <TableCell>{ROLE_LABELS[user.systemRole]}</TableCell>
                <TableCell>
                  <Badge variant={user.status === "ACTIVE" ? "default" : "secondary"}>
                    {user.status === "ACTIVE" ? "正常" : "已禁用"}
                  </Badge>
                </TableCell>
                <TableCell className="space-x-2 text-right">
                  <Button size="sm" variant="outline" onClick={() => openEdit(user)}>
                    编辑
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleResetPassword(user.id)}
                    disabled={isPending}
                  >
                    重置密码
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleToggleActive(user.id)}
                    disabled={isPending}
                  >
                    {user.status === "ACTIVE" ? "禁用" : "启用"}
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleDeleteUser(user)}
                    disabled={isPending}
                  >
                    删除
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!editingUser} onOpenChange={(value) => !value && setEditingUser(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>编辑用户</DialogTitle>
          </DialogHeader>
          {editingUser ? (
            <form action={handleUpdate} className="space-y-4">
              <div className="space-y-2">
                <Label>账号</Label>
                <Input value={editingUser.username} disabled />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-name">姓名</Label>
                <Input
                  id="edit-name"
                  name="name"
                  defaultValue={editingUser.name}
                  required
                />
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
              <div className="space-y-2">
                <Label>职级</Label>
                <Select
                  value={editJobLevelId}
                  items={jobLevelItems}
                  onValueChange={setSelectValue(setEditJobLevelId)}
                >
                  <SelectTrigger className="w-full">
                    <LabeledSelectValue items={jobLevelItems} placeholder="选择职级" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">未设置</SelectItem>
                    {jobLevels.map((j) => (
                      <SelectItem key={j.id} value={j.id}>
                        {j.code} · {j.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>系统角色</Label>
                <Select
                  value={editRole}
                  items={roleItems}
                  onValueChange={(value) => value && setEditRole(value as SystemRole)}
                >
                  <SelectTrigger className="w-full">
                    <LabeledSelectValue items={roleItems} placeholder="选择角色" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(ROLE_LABELS).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>所属项目</Label>
                <div className="flex flex-wrap gap-2 rounded-lg border p-3">
                  {allProjects.map((project) => (
                    <Badge
                      key={project.id}
                      variant={selectedProjectIds.includes(project.id) ? "default" : "outline"}
                      className="cursor-pointer"
                      onClick={() => toggleProject(project.id)}
                    >
                      {project.name}
                    </Badge>
                  ))}
                </div>
              </div>
              <Button type="submit" disabled={isPending}>
                保存
              </Button>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
