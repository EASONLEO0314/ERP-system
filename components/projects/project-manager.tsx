"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useState, useTransition } from "react";
import { MilestoneStatus, PhaseStatus, ProjectStatus, SystemRole } from "@prisma/client";
import { toast } from "sonner";
import {
  addProjectMemberNote,
  createProject,
  updateProject,
  updateProjectInsights,
  updateProjectPhase,
  type ProjectDetailData,
  type ProjectListFilter,
} from "@/lib/actions/projects";
import {
  createMilestone,
  deleteMilestone,
  updateMilestone,
} from "@/lib/actions/milestones";
import { generateProjectBrief } from "@/lib/actions/ai";
import {
  PHASE_STATUS_LABELS,
  PROJECT_STATUS_LABELS,
} from "@/lib/config";
import { formatDate } from "@/lib/dates";
import { isLateSubmission } from "@/lib/report-dates";
import { setSelectValue, buildSelectItems } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import { AiInsightCard } from "@/components/insights/ai-insight-card";
import { WeeklyPlanPanel } from "@/components/projects/weekly-plan-panel";
import { ProjectDetailNav } from "@/components/projects/project-detail-nav";
import { getProjectSubNav } from "@/lib/contextual-nav";
import type { ProjectHealthResult } from "@/lib/insights/project-health";

type LeaderOption = { id: string; name: string; username: string };
type CategoryOption = { id: string; name: string; templateKey: string };
type CustomerOption = { id: string; name: string };
type ProjectRoleOption = { id: string; name: string };

type ProjectRow = {
  id: string;
  name: string;
  code: string | null;
  status: ProjectStatus;
  category: { id: string; name: string };
  leader: { id: string; name: string };
  _count: { members: number; phases: number; reportItems: number };
};

type ProjectListProps = {
  projects: ProjectRow[];
  total?: number;
  page?: number;
  pageSize?: number;
  systemRole: SystemRole;
  leaders: LeaderOption[];
  categories: CategoryOption[];
  customers: CustomerOption[];
  initialFilters: ProjectListFilter;
};

export function ProjectList({
  projects,
  total,
  page,
  pageSize,
  systemRole,
  leaders,
  categories,
  customers,
  initialFilters,
}: ProjectListProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [customerId, setCustomerId] = useState<string>("none");
  const [leaderId, setLeaderId] = useState(leaders[0]?.id ?? "");
  const [filterCategoryId, setFilterCategoryId] = useState(initialFilters.categoryId ?? "");
  const [filterStatus, setFilterStatus] = useState(initialFilters.status ?? "");
  const [filterCreatedFrom, setFilterCreatedFrom] = useState(initialFilters.createdFrom ?? "");
  const [filterCreatedTo, setFilterCreatedTo] = useState(initialFilters.createdTo ?? "");
  const [isPending, startTransition] = useTransition();

  const leaderItems = buildSelectItems(leaders.map((leader) => [leader.id, leader.name]));
  const categoryItems = buildSelectItems(categories.map((category) => [category.id, category.name]));
  const selectedCategory = categories.find((c) => c.id === categoryId);
  const isBusinessCategory = selectedCategory?.templateKey === "BUSINESS";
  const customerItems = buildSelectItems([
    ["none", "不关联客户"] as [string, string],
    ...customers.map((c) => [c.id, c.name] as [string, string]),
  ]);
  const filterCategoryItems = buildSelectItems([
    ["", "全部类别"] as [string, string],
    ...categories.map((category) => [category.id, category.name] as [string, string]),
  ]);
  const filterStatusItems = buildSelectItems([
    ["", "全部状态"] as [string, string],
    ...Object.entries(PROJECT_STATUS_LABELS).map(
      ([value, label]) => [value, label] as [string, string],
    ),
  ]);

  function applyFilters() {
    const params = new URLSearchParams();
    if (filterCategoryId) params.set("categoryId", filterCategoryId);
    if (filterStatus) params.set("status", filterStatus);
    if (filterCreatedFrom) params.set("createdFrom", filterCreatedFrom);
    if (filterCreatedTo) params.set("createdTo", filterCreatedTo);
    const query = params.toString();
    router.push(query ? `/projects?${query}` : "/projects");
  }

  function clearFilters() {
    setFilterCategoryId("");
    setFilterStatus("");
    setFilterCreatedFrom("");
    setFilterCreatedTo("");
    router.push("/projects");
  }

  async function handleCreate(formData: FormData) {
    startTransition(async () => {
      const result = await createProject({
        categoryId,
        name: String(formData.get("name") ?? ""),
        description: String(formData.get("description") ?? "") || undefined,
        leaderId,
        customerId:
          isBusinessCategory && customerId !== "none" ? customerId : undefined,
      });

      toast[result.success ? "success" : "error"](result.message);
      if (result.success) {
        setOpen(false);
      }
    });
  }

  return (
    <div className="space-y-4 p-4 sm:p-6">
      {systemRole === SystemRole.SUPER_ADMIN ? (
        <div className="flex justify-end">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger className="inline-flex">
              <Button>新建项目</Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>新建项目</DialogTitle>
              </DialogHeader>
              <form action={handleCreate} className="space-y-4">
                <div className="space-y-2">
                  <Label>项目类别</Label>
                  <Select
                    value={categoryId}
                    items={categoryItems}
                    onValueChange={setSelectValue(setCategoryId)}
                  >
                    <SelectTrigger className="w-full">
                      <LabeledSelectValue items={categoryItems} placeholder="选择类别" />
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
                {isBusinessCategory ? (
                  <div className="space-y-2">
                    <Label>客户（可选）</Label>
                    <Select
                      value={customerId}
                      items={customerItems}
                      onValueChange={setSelectValue(setCustomerId)}
                    >
                      <SelectTrigger className="w-full">
                        <LabeledSelectValue items={customerItems} placeholder="选择客户" />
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
                <div className="space-y-2">
                  <Label htmlFor="name">项目名称</Label>
                  <Input id="name" name="name" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">描述</Label>
                  <Textarea id="description" name="description" />
                </div>
                <div className="space-y-2">
                  <Label>负责人</Label>
                  <Select
                    value={leaderId}
                    items={leaderItems}
                    onValueChange={setSelectValue(setLeaderId)}
                  >
                    <SelectTrigger className="w-full">
                      <LabeledSelectValue items={leaderItems} placeholder="选择负责人" />
                    </SelectTrigger>
                    <SelectContent>
                      {leaders.map((leader) => (
                        <SelectItem key={leader.id} value={leader.id}>
                          {leader.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button type="submit" disabled={isPending || !categoryId || !leaderId}>
                  创建
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">筛选</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-2">
            <Label>类别</Label>
            <Select
              value={filterCategoryId}
              items={filterCategoryItems}
              onValueChange={setSelectValue(setFilterCategoryId)}
            >
              <SelectTrigger className="w-full">
                <LabeledSelectValue items={filterCategoryItems} placeholder="全部类别" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">全部类别</SelectItem>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>状态</Label>
            <Select
              value={filterStatus}
              items={filterStatusItems}
              onValueChange={setSelectValue(setFilterStatus)}
            >
              <SelectTrigger className="w-full">
                <LabeledSelectValue items={filterStatusItems} placeholder="全部状态" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">全部状态</SelectItem>
                {Object.entries(PROJECT_STATUS_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="createdFrom">创建起始</Label>
            <Input
              id="createdFrom"
              type="date"
              value={filterCreatedFrom}
              onChange={(event) => setFilterCreatedFrom(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="createdTo">创建截止</Label>
            <Input
              id="createdTo"
              type="date"
              value={filterCreatedTo}
              onChange={(event) => setFilterCreatedTo(event.target.value)}
            />
          </div>
          <div className="flex items-end gap-2">
            <Button onClick={applyFilters} className="flex-1">
              应用
            </Button>
            <Button variant="outline" onClick={clearFilters}>
              重置
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="overflow-x-auto rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>项目名称</TableHead>
              <TableHead>编号</TableHead>
              <TableHead>类别</TableHead>
              <TableHead>负责人</TableHead>
              <TableHead>阶段数</TableHead>
              <TableHead>状态</TableHead>
              <TableHead>成员数</TableHead>
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {projects.map((project) => (
              <TableRow key={project.id}>
                <TableCell className="font-medium">{project.name}</TableCell>
                <TableCell>{project.code ?? "-"}</TableCell>
                <TableCell>{project.category.name}</TableCell>
                <TableCell>{project.leader.name}</TableCell>
                <TableCell>{project._count.phases}</TableCell>
                <TableCell>
                  <Badge variant="outline">{PROJECT_STATUS_LABELS[project.status]}</Badge>
                </TableCell>
                <TableCell>{project._count.members}</TableCell>
                <TableCell className="text-right">
                  <Link href={`/projects/${project.id}`}>
                    <Button size="sm" variant="outline">
                      查看详情
                    </Button>
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

      {total != null && total > (pageSize ?? 20) && (
        <div className="flex items-center justify-between px-4 py-3">
          <p className="text-sm text-muted-foreground">
            共 {total} 个项目，第 {page ?? 1} / {Math.ceil(total / (pageSize ?? 20))} 页
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={(page ?? 1) <= 1}
              onClick={() => {
                const params = new URLSearchParams(window.location.search);
                params.set("page", String((page ?? 1) - 1));
                router.push(`/projects?${params.toString()}`);
              }}
            >
              上一页
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={(page ?? 1) >= Math.ceil(total / (pageSize ?? 20))}
              onClick={() => {
                const params = new URLSearchParams(window.location.search);
                params.set("page", String((page ?? 1) + 1));
                router.push(`/projects?${params.toString()}`);
              }}
            >
              下一页
            </Button>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

export function ProjectDetailView({
  project,
  reports,
  availableMembers,
  systemRole,
  leaders,
  projectRoles,
  health,
  cachedBrief,
  customers = [],
  planMembers = [],
  fillableProjectsForPlan = [],
}: {
  project: ProjectDetailData;
  customers?: CustomerOption[];
  planMembers?: Array<{ id: string; name: string; departmentName: string | null }>;
  fillableProjectsForPlan?: Array<{ id: string; name: string; code: string | null }>;
  reports: Array<{
    id: string;
    date: Date;
    submittedAt: Date;
    hours: number;
    content: string;
    workStatus: string;
    user: { id: string; name: string; department: string | null };
  }>;
  availableMembers: Array<{ id: string; name: string; department: string | null }>;
  systemRole: SystemRole;
  leaders: LeaderOption[];
  projectRoles: ProjectRoleOption[];
  health: ProjectHealthResult;
  cachedBrief?: string | null;
}) {
  const [status, setStatus] = useState(project.status);
  const [leaderId, setLeaderId] = useState(project.leader.id);
  const [memberId, setMemberId] = useState(availableMembers[0]?.id ?? "");
  const [projectRoleId, setProjectRoleId] = useState(projectRoles[0]?.id ?? "");
  const [noteContent, setNoteContent] = useState("");
  const [aiContext, setAiContext] = useState(project.aiContext ?? "");
  const [riskNotes, setRiskNotes] = useState(project.riskNotes ?? "");
  const [customerId, setCustomerId] = useState(project.customer?.id ?? "none");
  const [isPending, startTransition] = useTransition();
  const leaderItems = buildSelectItems(leaders.map((leader) => [leader.id, leader.name]));
  const statusItems = PROJECT_STATUS_LABELS;
  const isBusinessProject = project.category.templateKey === "BUSINESS";
  const customerItems = buildSelectItems([
    ["none", "不关联客户"] as [string, string],
    ...customers.map((c) => [c.id, c.name] as [string, string]),
  ]);

  const budgetPercent =
    project.budgetHours && project.budgetHours > 0
      ? Math.round((project.usedHours / project.budgetHours) * 100)
      : null;
  const isOverBudget = budgetPercent !== null && budgetPercent > 100;
  const canManage =
    systemRole === SystemRole.SUPER_ADMIN || systemRole === SystemRole.LEADER;
  const isMember = systemRole === SystemRole.MEMBER || systemRole === SystemRole.SALES;

  async function handleUpdateInsights() {
    startTransition(async () => {
      const result = await updateProjectInsights({
        projectId: project.id,
        aiContext,
        riskNotes,
      });
      toast[result.success ? "success" : "error"](result.message);
    });
  }

  async function handleAddNote() {
    if (!noteContent.trim()) return;
    startTransition(async () => {
      const result = await addProjectMemberNote({
        projectId: project.id,
        content: noteContent,
      });
      toast[result.success ? "success" : "error"](result.message);
      if (result.success) setNoteContent("");
    });
  }

  async function handleUpdate(formData: FormData) {
    startTransition(async () => {
      const budgetRaw = String(formData.get("budgetHours") ?? "");
      const result = await updateProject({
        id: project.id,
        leaderId: systemRole === SystemRole.SUPER_ADMIN ? leaderId : undefined,
        description: String(formData.get("description") ?? "") || undefined,
        code: String(formData.get("code") ?? "") || undefined,
        status,
        budgetHours: budgetRaw ? Number(budgetRaw) : null,
        startDate: String(formData.get("startDate") ?? "") || undefined,
        endDate: String(formData.get("endDate") ?? "") || undefined,
      });

      toast[result.success ? "success" : "error"](result.message);
    });
  }

  async function handleUpdateCustomer() {
    startTransition(async () => {
      const result = await updateProject({
        id: project.id,
        status: project.status,
        customerId: customerId !== "none" ? customerId : null,
      });
      toast[result.success ? "success" : "error"](result.message);
    });
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <ProjectDetailNav items={getProjectSubNav(project.id, canManage)} />

      {health.alerts.length > 0 ? (
        <Card id="health" className="scroll-mt-24 border-l-4 border-l-amber-500">
          <CardHeader>
            <CardTitle className="text-base">项目健康预警</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {health.alerts.map((alert, index) => (
              <div key={index} className="flex flex-wrap items-center gap-2 text-sm">
                <Badge
                  variant={
                    alert.level === "danger"
                      ? "destructive"
                      : alert.level === "warning"
                        ? "outline"
                        : "secondary"
                  }
                >
                  {alert.level === "danger" ? "紧急" : alert.level === "warning" ? "预警" : "说明"}
                </Badge>
                <span>{alert.message}</span>
              </div>
            ))}
            {health.timePercent !== null && health.budgetPercent !== null ? (
              <p className="text-xs text-muted-foreground">
                时间进度 {health.timePercent}% · 预算消耗 {health.budgetPercent}%
              </p>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <div id="overview" className="scroll-mt-24 grid gap-4 lg:grid-cols-3">
        <Card className="border-l-4 border-l-primary lg:col-span-2">
          <CardHeader>
            <CardTitle>{project.name}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">{project.description ?? "暂无描述"}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-sm text-muted-foreground">类别</p>
                <p>{project.category.name}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">负责人</p>
                <p>{project.leader.name}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">状态</p>
                <p>{PROJECT_STATUS_LABELS[project.status]}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">起止日期</p>
                <p>
                  {project.startDate ? formatDate(project.startDate) : "-"} ~{" "}
                  {project.endDate ? formatDate(project.endDate) : "-"}
                </p>
              </div>
            </div>

            {project.budgetHours ? (
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>工时进度</span>
                  <span className={isOverBudget ? "font-medium text-destructive" : ""}>
                    {project.usedHours} / {project.budgetHours} 小时
                    {budgetPercent !== null ? ` (${budgetPercent}%)` : ""}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full ${isOverBudget ? "bg-destructive" : "bg-primary"}`}
                    style={{ width: `${Math.min(budgetPercent ?? 0, 100)}%` }}
                  />
                </div>
                {isOverBudget ? (
                  <p className="text-sm text-destructive">已超出预算工时，请关注项目投入</p>
                ) : null}
              </div>
            ) : null}
          </CardContent>
        </Card>

        {canManage ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">编辑项目</CardTitle>
            </CardHeader>
            <CardContent>
              <form action={handleUpdate} className="space-y-3">
                {systemRole === SystemRole.SUPER_ADMIN ? (
                  <>
                    <Input name="code" defaultValue={project.code ?? ""} placeholder="项目编号" />
                    <Select
                      value={leaderId}
                      items={leaderItems}
                      onValueChange={setSelectValue(setLeaderId)}
                    >
                      <SelectTrigger className="w-full">
                        <LabeledSelectValue items={leaderItems} placeholder="负责人" />
                      </SelectTrigger>
                      <SelectContent>
                        {leaders.map((leader) => (
                          <SelectItem key={leader.id} value={leader.id}>
                            {leader.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </>
                ) : null}
                <Textarea
                  name="description"
                  defaultValue={project.description ?? ""}
                  placeholder="项目描述"
                />
                <Select
                  value={status}
                  items={statusItems}
                  onValueChange={(value) => value && setStatus(value as ProjectStatus)}
                >
                  <SelectTrigger className="w-full">
                    <LabeledSelectValue items={statusItems} placeholder="选择状态" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(PROJECT_STATUS_LABELS).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  name="budgetHours"
                  type="number"
                  step="0.5"
                  defaultValue={project.budgetHours ?? ""}
                  placeholder="工时预算"
                />
                <Input
                  name="startDate"
                  type="date"
                  defaultValue={project.startDate ? formatDate(project.startDate) : ""}
                />
                <Input
                  name="endDate"
                  type="date"
                  defaultValue={project.endDate ? formatDate(project.endDate) : ""}
                />
                <Button type="submit" disabled={isPending} className="w-full">
                  保存
                </Button>
              </form>
            </CardContent>
          </Card>
        ) : null}
      </div>

      {isBusinessProject ? (
        <Card className="scroll-mt-24">
          <CardHeader>
            <CardTitle className="text-base">客户</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {project.customer ? (
              <p className="text-sm">
                当前客户：
                <Link
                  href={`/customers/${project.customer.id}`}
                  className="ml-1 font-medium hover:underline"
                >
                  {project.customer.name}
                </Link>
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">尚未关联客户</p>
            )}
            {canManage ? (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Select
                  value={customerId}
                  items={customerItems}
                  onValueChange={setSelectValue(setCustomerId)}
                >
                  <SelectTrigger className="w-full sm:max-w-xs">
                    <LabeledSelectValue items={customerItems} placeholder="选择客户" />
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
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleUpdateCustomer}
                  disabled={isPending}
                >
                  保存客户关联
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <div id="phases" className="scroll-mt-24">
        <ProjectPhasesPanel
          phases={project.phases}
          canManage={canManage}
          isPending={isPending}
        />
      </div>

      {canManage ? (
        <Card id="insights" className="scroll-mt-24 border-l-4 border-l-blue-500/60">
          <CardHeader>
            <CardTitle className="text-base">项目背景与风险</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2">
              <Label>AI 背景（供填报草稿参考）</Label>
              <Textarea
                value={aiContext}
                onChange={(e) => setAiContext(e.target.value)}
                placeholder="项目目标、当前阶段重点…"
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label>总体风险说明</Label>
              <Textarea
                value={riskNotes}
                onChange={(e) => setRiskNotes(e.target.value)}
                placeholder="负责人侧风险与需关注事项…"
                rows={3}
              />
            </div>
            <Button onClick={handleUpdateInsights} disabled={isPending}>
              保存背景与风险
            </Button>
          </CardContent>
        </Card>
      ) : project.aiContext || project.riskNotes ? (
        <Card id="insights" className="scroll-mt-24">
          <CardHeader>
            <CardTitle className="text-base">项目背景与风险</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {project.aiContext ? (
              <div>
                <p className="font-medium text-muted-foreground">项目背景</p>
                <p className="mt-1 whitespace-pre-wrap">{project.aiContext}</p>
              </div>
            ) : null}
            {project.riskNotes ? (
              <div>
                <p className="font-medium text-muted-foreground">风险说明</p>
                <p className="mt-1 whitespace-pre-wrap">{project.riskNotes}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <div id="weekly-plan" className="scroll-mt-24">
        <WeeklyPlanPanel
          projectId={project.id}
          projectName={project.name}
          members={planMembers}
          fillableProjects={fillableProjectsForPlan}
          canManage={canManage}
        />
      </div>

      <Card id="notes" className="scroll-mt-24">
        <CardHeader>
          <CardTitle className="text-base">成员困难说明</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {isMember || canManage ? (
            <div className="space-y-2">
              <Textarea
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="描述当前遇到的困难、阻塞或需要协调的事项…"
                rows={2}
              />
              <Button onClick={handleAddNote} disabled={isPending || !noteContent.trim()} size="sm">
                提交说明
              </Button>
            </div>
          ) : null}
          {project.memberNotes.length > 0 ? (
            <div className="space-y-3">
              {project.memberNotes.map((note) => (
                <div key={note.id} className="rounded-lg border p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
                    <span className="font-medium text-foreground">{note.user.name}</span>
                    <span>{formatDate(note.createdAt)}</span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap">{note.content}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">暂无成员说明</p>
          )}
        </CardContent>
      </Card>

      <div id="ai-brief" className="scroll-mt-24">
        <AiInsightCard
          title="AI 项目简报"
          description="基于预算、里程碑与成员反馈生成风险解读"
          initialContent={cachedBrief}
          onGenerate={(force) => generateProjectBrief(project.id, force)}
        />
      </div>

      {canManage ? (
        <div id="members" className="scroll-mt-24">
          <ProjectMembersPanel
          projectId={project.id}
          members={project.members}
          availableMembers={availableMembers.filter(
            (member) => !project.members.some((item) => item.userId === member.id),
          )}
          memberId={memberId}
          setMemberId={setMemberId}
          projectRoleId={projectRoleId}
          setProjectRoleId={setProjectRoleId}
          projectRoles={projectRoles}
        />
        </div>
      ) : null}

      {canManage ? (
        <Card id="reports" className="scroll-mt-24">
          <CardHeader>
            <CardTitle className="text-base">日报流水</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>日期</TableHead>
                  <TableHead>成员</TableHead>
                  <TableHead>部门</TableHead>
                  <TableHead>工作状态</TableHead>
                  <TableHead>工时</TableHead>
                  <TableHead>工作内容</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reports.map((report) => (
                  <TableRow key={report.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {formatDate(report.date)}
                        {isLateSubmission(report.date, report.submittedAt) ? (
                          <Badge variant="outline" className="text-amber-600">
                            迟交
                          </Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>{report.user.name}</TableCell>
                    <TableCell>{report.user.department ?? "-"}</TableCell>
                    <TableCell>{report.workStatus}</TableCell>
                    <TableCell>{report.hours} 小时</TableCell>
                    <TableCell className="max-w-md whitespace-pre-wrap">{report.content}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function ProjectPhasesPanel({
  phases,
  canManage,
  isPending,
}: {
  phases: ProjectDetailData["phases"];
  canManage: boolean;
  isPending: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const statusItems = buildSelectItems(
    Object.entries(PHASE_STATUS_LABELS).map(([value, label]) => [value, label]),
  );

  function handleUpdatePhase(
    phase: ProjectDetailData["phases"][number],
    updates: { status?: PhaseStatus; startDate?: string; endDate?: string },
  ) {
    startTransition(async () => {
      const result = await updateProjectPhase({
        phaseId: phase.id,
        status: updates.status,
        startDate: updates.startDate,
        endDate: updates.endDate,
      });
      toast[result.success ? "success" : "error"](result.message);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">项目阶段</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>阶段</TableHead>
              <TableHead>状态</TableHead>
              <TableHead>开始日期</TableHead>
              <TableHead>结束日期</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {phases.map((phase) => (
              <Fragment key={phase.id}>
                <TableRow>
                  <TableCell>
                    <div>
                      <p className="font-medium">{phase.phaseName}</p>
                      <p className="text-xs text-muted-foreground">{phase.phaseCode}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    {canManage ? (
                      <Select
                        value={phase.status}
                        items={statusItems}
                        onValueChange={(value) =>
                          value && handleUpdatePhase(phase, { status: value as PhaseStatus })
                        }
                      >
                        <SelectTrigger className="w-[140px]">
                          <LabeledSelectValue items={statusItems} />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(PHASE_STATUS_LABELS).map(([value, label]) => (
                            <SelectItem key={value} value={value}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Badge variant="outline">{PHASE_STATUS_LABELS[phase.status]}</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {canManage ? (
                      <Input
                        type="date"
                        defaultValue={phase.startDate ? formatDate(phase.startDate) : ""}
                        disabled={pending || isPending}
                        onBlur={(event) => {
                          const value = event.target.value;
                          if (value !== (phase.startDate ? formatDate(phase.startDate) : "")) {
                            handleUpdatePhase(phase, { startDate: value || undefined });
                          }
                        }}
                      />
                    ) : (
                      phase.startDate ? formatDate(phase.startDate) : "-"
                    )}
                  </TableCell>
                  <TableCell>
                    {canManage ? (
                      <Input
                        type="date"
                        defaultValue={phase.endDate ? formatDate(phase.endDate) : ""}
                        disabled={pending || isPending}
                        onBlur={(event) => {
                          const value = event.target.value;
                          if (value !== (phase.endDate ? formatDate(phase.endDate) : "")) {
                            handleUpdatePhase(phase, { endDate: value || undefined });
                          }
                        }}
                      />
                    ) : (
                      phase.endDate ? formatDate(phase.endDate) : "-"
                    )}
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell colSpan={4} className="bg-muted/30">
                    <PhaseMilestonesSection
                      phase={phase}
                      canManage={canManage}
                      isPending={pending || isPending}
                    />
                  </TableCell>
                </TableRow>
              </Fragment>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function ProjectMembersPanel({
  projectId,
  members,
  availableMembers,
  memberId,
  setMemberId,
  projectRoleId,
  setProjectRoleId,
  projectRoles,
}: {
  projectId: string;
  members: ProjectDetailData["members"];
  availableMembers: Array<{ id: string; name: string; department: string | null }>;
  memberId: string;
  setMemberId: (value: string) => void;
  projectRoleId: string;
  setProjectRoleId: (value: string) => void;
  projectRoles: ProjectRoleOption[];
}) {
  const [isPending, startTransition] = useTransition();
  const memberItems = buildSelectItems(
    availableMembers.map((member) => [
      member.id,
      `${member.name}${member.department ? `（${member.department}）` : ""}`,
    ]),
  );
  const roleItems = buildSelectItems(projectRoles.map((role) => [role.id, role.name]));

  async function handleAddMember() {
    if (!memberId || !projectRoleId) return;

    startTransition(async () => {
      const { addProjectMember } = await import("@/lib/actions/projects");
      const result = await addProjectMember({ projectId, userId: memberId, projectRoleId });
      toast[result.success ? "success" : "error"](result.message);
    });
  }

  async function handleRemoveMember(userId: string) {
    startTransition(async () => {
      const { removeProjectMember } = await import("@/lib/actions/projects");
      const result = await removeProjectMember({ projectId, userId });
      toast[result.success ? "success" : "error"](result.message);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">项目成员</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col gap-2 lg:flex-row">
          <Select
            value={memberId}
            items={memberItems}
            onValueChange={setSelectValue(setMemberId)}
          >
            <SelectTrigger className="w-full lg:flex-1">
              <LabeledSelectValue items={memberItems} placeholder="选择执行人" />
            </SelectTrigger>
            <SelectContent>
              {availableMembers.map((member) => (
                <SelectItem key={member.id} value={member.id}>
                  {member.name}
                  {member.department ? `（${member.department}）` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={projectRoleId}
            items={roleItems}
            onValueChange={setSelectValue(setProjectRoleId)}
          >
            <SelectTrigger className="w-full lg:w-[180px]">
              <LabeledSelectValue items={roleItems} placeholder="项目角色" />
            </SelectTrigger>
            <SelectContent>
              {projectRoles.map((role) => (
                <SelectItem key={role.id} value={role.id}>
                  {role.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            onClick={handleAddMember}
            disabled={isPending || !memberId || !projectRoleId}
          >
            添加成员
          </Button>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>姓名</TableHead>
              <TableHead>部门</TableHead>
              <TableHead>项目角色</TableHead>
              <TableHead>职级</TableHead>
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((member) => (
              <TableRow key={member.userId}>
                <TableCell>{member.user.name}</TableCell>
                <TableCell>{member.user.department ?? "-"}</TableCell>
                <TableCell>{member.projectRole.name}</TableCell>
                <TableCell>{member.user.jobLevel?.name ?? "-"}</TableCell>
                <TableCell className="text-right">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleRemoveMember(member.userId)}
                    disabled={isPending}
                  >
                    移除
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

const MILESTONE_STATUS_LABELS: Record<MilestoneStatus, string> = {
  PENDING: "待完成",
  DONE: "已完成",
};

function PhaseMilestonesSection({
  phase,
  canManage,
  isPending,
}: {
  phase: ProjectDetailData["phases"][number];
  canManage: boolean;
  isPending: boolean;
}) {
  const [name, setName] = useState("");
  const [type, setType] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [pending, startTransition] = useTransition();

  function handleCreate() {
    if (!name.trim()) return;
    startTransition(async () => {
      const result = await createMilestone({
        phaseId: phase.id,
        name,
        type: type || undefined,
        dueDate: dueDate || undefined,
      });
      toast[result.success ? "success" : "error"](result.message);
      if (result.success) {
        setName("");
        setType("");
        setDueDate("");
      }
    });
  }

  function toggleStatus(milestone: (typeof phase.milestones)[number]) {
    startTransition(async () => {
      const result = await updateMilestone({
        id: milestone.id,
        phaseId: phase.id,
        name: milestone.name,
        type: milestone.type ?? undefined,
        dueDate: milestone.dueDate ? formatDate(milestone.dueDate) : undefined,
        status:
          milestone.status === MilestoneStatus.DONE
            ? MilestoneStatus.PENDING
            : MilestoneStatus.DONE,
      });
      toast[result.success ? "success" : "error"](result.message);
    });
  }

  function handleDelete(milestoneId: string) {
    startTransition(async () => {
      const result = await deleteMilestone(phase.id, milestoneId);
      toast[result.success ? "success" : "error"](result.message);
    });
  }

  return (
    <div className="space-y-3 py-2">
      <p className="text-xs font-medium text-muted-foreground">阶段里程碑</p>
      {canManage ? (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="名称，如 PPT"
          />
          <Input
            value={type}
            onChange={(e) => setType(e.target.value)}
            placeholder="类型（可选）"
          />
          <Input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
          <Button onClick={handleCreate} disabled={pending || isPending}>
            添加
          </Button>
        </div>
      ) : null}
      {phase.milestones.length > 0 ? (
        <div className="space-y-2">
          {phase.milestones.map((milestone) => (
            <div
              key={milestone.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background px-3 py-2 text-sm"
            >
              <div>
                <span className="font-medium">{milestone.name}</span>
                {milestone.type ? (
                  <span className="ml-2 text-muted-foreground">({milestone.type})</span>
                ) : null}
                {milestone.dueDate ? (
                  <span className="ml-2 text-muted-foreground">
                    目标：{formatDate(milestone.dueDate)}
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <Badge
                  variant={milestone.status === MilestoneStatus.DONE ? "secondary" : "outline"}
                >
                  {MILESTONE_STATUS_LABELS[milestone.status]}
                </Badge>
                {canManage ? (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pending || isPending}
                      onClick={() => toggleStatus(milestone)}
                    >
                      {milestone.status === MilestoneStatus.DONE ? "标为待完成" : "标为完成"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pending || isPending}
                      onClick={() => handleDelete(milestone.id)}
                    >
                      删除
                    </Button>
                  </>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">本阶段暂无里程碑</p>
      )}
    </div>
  );
}
