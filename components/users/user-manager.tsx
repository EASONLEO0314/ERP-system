"use client";

import { useMemo, useState, useTransition } from "react";
import { EmployeeType, SystemRole, UserStatus, WorkScheduleType } from "@prisma/client";
import { toast } from "sonner";
import {
  createUser,
  deleteUser,
  resetUserPassword,
  syncUserProjects,
  toggleUserActive,
  updateUser,
} from "@/lib/actions/users";
import { EMPLOYEE_TYPE_LABELS, ROLE_LABELS, WORK_SCHEDULE_LABELS } from "@/lib/config";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getProjectColorStyle } from "@/lib/project-colors";
import { Search } from "lucide-react";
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

type UserRow = {
  id: string;
  username: string;
  name: string;
  departmentId: string | null;
  departmentName: string | null;
  systemRole: SystemRole;
  role: SystemRole;
  employeeType: EmployeeType;
  jobLevelId: string | null;
  jobLevel: { id: string; code: string; name: string } | null;
  status: UserStatus;
  workScheduleType: WorkScheduleType;
  standardDailyHours: number;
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
  const [searchQuery, setSearchQuery] = useState("");
  const [groupBy, setGroupBy] = useState<"none" | "department" | "role" | "status">("none");
  const [sortBy, setSortBy] = useState<"name-asc" | "name-desc" | "created-asc" | "created-desc" | "role">("name-asc");
  const [open, setOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRow | null>(null);
  const [createRole, setCreateRole] = useState<SystemRole>(SystemRole.MEMBER);
  const [editRole, setEditRole] = useState<SystemRole>(SystemRole.MEMBER);
  const [createEmployeeType, setCreateEmployeeType] = useState<EmployeeType>(
    EmployeeType.FULL_TIME,
  );
  const [editEmployeeType, setEditEmployeeType] = useState<EmployeeType>(
    EmployeeType.FULL_TIME,
  );
  const [createDepartmentId, setCreateDepartmentId] = useState<string>("none");
  const [editDepartmentId, setEditDepartmentId] = useState<string>("none");
  const [createJobLevelId, setCreateJobLevelId] = useState<string>("none");
  const [editJobLevelId, setEditJobLevelId] = useState<string>("none");
  const [editWorkScheduleType, setEditWorkScheduleType] = useState<WorkScheduleType>(
    WorkScheduleType.FIXED,
  );
  const [editStandardDailyHours, setEditStandardDailyHours] = useState("8");
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();
  const roleItems = ROLE_LABELS;
  const employeeTypeItems = EMPLOYEE_TYPE_LABELS;

  const departmentItems = mergeSelectItems(
    { none: "未分配" },
    buildSelectItems(departments.map((d) => [d.id, d.name])),
  );

  const jobLevelItems = mergeSelectItems(
    { none: "未设置" },
    buildSelectItems(jobLevels.map((j) => [j.id, `${j.code} · ${j.name}`])),
  );

  const filteredUsers = useMemo(() => {
    if (!searchQuery) return users;
    const q = searchQuery.toLowerCase();
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        (u.departmentName ?? "").toLowerCase().includes(q) ||
        u.projects.some((p) => p.name.toLowerCase().includes(q)),
    );
  }, [users, searchQuery]);

  const sortedUsers = useMemo(() => {
    const arr = [...filteredUsers];
    switch (sortBy) {
      case "name-asc":
        arr.sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
        break;
      case "name-desc":
        arr.sort((a, b) => b.name.localeCompare(a.name, "zh-CN"));
        break;
      case "created-asc":
        arr.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        break;
      case "created-desc":
        arr.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        break;
      case "role": {
        const order = { SUPER_ADMIN: 0, LEADER: 1, MEMBER: 2, SALES: 3 } as const;
        arr.sort((a, b) => order[a.systemRole] - order[b.systemRole]);
        break;
      }
    }
    return arr;
  }, [filteredUsers, sortBy]);

  const groupedUsers = useMemo(() => {
    if (groupBy === "none") return null;
    const map = new Map<string, UserRow[]>();
    for (const u of sortedUsers) {
      const key =
        groupBy === "department"
          ? u.departmentName || "未分配部门"
          : groupBy === "role"
            ? ROLE_LABELS[u.systemRole]
            : u.status === "ACTIVE" ? "正常" : "已禁用";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(u);
    }
    return Array.from(map.entries());
  }, [sortedUsers, groupBy]);

  async function handleCreate(formData: FormData) {
    startTransition(async () => {
      const result = await createUser({
        username: String(formData.get("username") ?? ""),
        name: String(formData.get("name") ?? ""),
        departmentId: createDepartmentId !== "none" ? createDepartmentId : undefined,
        systemRole: createRole,
        employeeType: createEmployeeType,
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
        employeeType: editEmployeeType,
        jobLevelId: editJobLevelId === "none" ? null : editJobLevelId,
        workScheduleType: editWorkScheduleType,
        standardDailyHours: Number(editStandardDailyHours) || 8,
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
    setEditEmployeeType(user.employeeType);
    setEditWorkScheduleType(user.workScheduleType);
    setEditStandardDailyHours(String(user.standardDailyHours));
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
      <div className="flex justify-end flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="搜索姓名、账号、部门、项目..."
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
            <SelectItem value="role">按角色分组</SelectItem>
            <SelectItem value="status">按状态分组</SelectItem>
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
            <SelectItem value="created-asc">创建时间升序</SelectItem>
            <SelectItem value="created-desc">创建时间降序</SelectItem>
            <SelectItem value="role">角色排序</SelectItem>
          </SelectContent>
        </Select>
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
              <div className="space-y-2">
                <Label>员工类型</Label>
                <Select
                  value={createEmployeeType}
                  items={employeeTypeItems}
                  onValueChange={(value) => value && setCreateEmployeeType(value as EmployeeType)}
                >
                  <SelectTrigger className="w-full">
                    <LabeledSelectValue items={employeeTypeItems} placeholder="选择员工类型" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(EMPLOYEE_TYPE_LABELS).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button type="submit" disabled={isPending}>
                创建
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {sortedUsers.length === 0 ? (
        <div className="p-6 text-center text-sm text-muted-foreground">
          没有找到匹配的记录
        </div>
      ) : groupedUsers ? (
        <div className="space-y-6">
          {groupedUsers.map(([groupName, items]) => (
            <div key={groupName}>
              <h3 className="text-base font-semibold mb-2 flex items-center gap-2">
                {groupName}
                <Badge variant="secondary">{items.length}</Badge>
              </h3>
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
                      <TableHead>工时制度</TableHead>
                      <TableHead>状态</TableHead>
                      <TableHead className="text-right">操作</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((user) => (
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
                                <span
                                  key={p.id}
                                  className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium"
                                  style={getProjectColorStyle(p.name)}
                                >
                                  {p.name}
                                </span>
                              ))
                            ) : (
                              "-"
                            )}
                          </div>
                        </TableCell>
                        <TableCell>{ROLE_LABELS[user.systemRole]}</TableCell>
                        <TableCell>
                          {EMPLOYEE_TYPE_LABELS[user.employeeType]} · {WORK_SCHEDULE_LABELS[user.workScheduleType]}
                          {user.workScheduleType === WorkScheduleType.FIXED
                            ? ` · ${user.standardDailyHours}h`
                            : ""}
                        </TableCell>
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
            </div>
          ))}
        </div>
      ) : (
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
              <TableHead>工时制度</TableHead>
              <TableHead>状态</TableHead>
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedUsers.map((user) => (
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
                        <span
                          key={p.id}
                          className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium"
                          style={getProjectColorStyle(p.name)}
                        >
                          {p.name}
                        </span>
                      ))
                    ) : (
                      "-"
                    )}
                  </div>
                </TableCell>
                <TableCell>{ROLE_LABELS[user.systemRole]}</TableCell>
                <TableCell>
                  {EMPLOYEE_TYPE_LABELS[user.employeeType]} · {WORK_SCHEDULE_LABELS[user.workScheduleType]}
                  {user.workScheduleType === WorkScheduleType.FIXED
                    ? ` · ${user.standardDailyHours}h`
                    : ""}
                </TableCell>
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
      )}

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
                <Label>员工类型</Label>
                <Select
                  value={editEmployeeType}
                  items={employeeTypeItems}
                  onValueChange={(value) => value && setEditEmployeeType(value as EmployeeType)}
                >
                  <SelectTrigger className="w-full">
                    <LabeledSelectValue items={employeeTypeItems} placeholder="选择员工类型" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(EMPLOYEE_TYPE_LABELS).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
                <Label>工时制度</Label>
                <Select
                  value={editWorkScheduleType}
                  items={WORK_SCHEDULE_LABELS}
                  onValueChange={(value) =>
                    value && setEditWorkScheduleType(value as WorkScheduleType)
                  }
                >
                  <SelectTrigger className="w-full">
                    <LabeledSelectValue items={WORK_SCHEDULE_LABELS} placeholder="选择制度" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(WORK_SCHEDULE_LABELS).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {editWorkScheduleType === WorkScheduleType.FIXED ? (
                <div className="space-y-2">
                  <Label htmlFor="standardDailyHours">标准日工时</Label>
                  <Input
                    id="standardDailyHours"
                    type="number"
                    min="1"
                    max="24"
                    step="0.5"
                    value={editStandardDailyHours}
                    onChange={(e) => setEditStandardDailyHours(e.target.value)}
                  />
                </div>
              ) : null}
              <div className="space-y-2">
                <Label>所属项目</Label>
                <div className="flex flex-wrap gap-2 rounded-lg border p-3">
                  {allProjects.map((project) => (
                    <span
                      key={project.id}
                      className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium cursor-pointer transition-opacity hover:opacity-80"
                      style={getProjectColorStyle(project.name, selectedProjectIds.includes(project.id))}
                      onClick={() => toggleProject(project.id)}
                    >
                      {project.name}
                    </span>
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
