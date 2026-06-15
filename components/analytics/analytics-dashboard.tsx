"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ProjectStatus, SystemRole } from "@prisma/client";
import { toast } from "sonner";
import { adminDeleteReportItem } from "@/lib/actions/reports";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TeamWorkloadRow } from "@/lib/insights/team-workload";
import type { TeamAnalyticsSummary } from "@/lib/reports-aggregation";
import { AiAssistantSheet } from "@/components/insights/ai-assistant-sheet";
import { TeamWorkloadPanel } from "@/components/insights/team-workload-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PROJECT_STATUS_LABELS } from "@/lib/config";
import { formatDate, getWeekRange } from "@/lib/dates";
import type { ReportLineItem } from "@/lib/reports-aggregation";
import { buildSelectItems, mergeSelectItems, setSelectValue } from "@/lib/utils";
import { getChartColor } from "@/lib/chart-colors";

type AnalyticsDashboardProps = {
  initialData: {
    summary: {
      totalHours: number;
      averageHoursPerPerson: number;
      activeProjectCount: number;
      unfilledCount: number;
      unfilledUsers: Array<{ id: string; name: string; departmentName: string | null }>;
      projectHours: Array<{ name: string; hours: number }>;
      userHours: Array<{ name: string; departmentName: string | null; hours: number }>;
      departmentHours: Array<{ department: string; hours: number }>;
      trend: Array<{ date: string; hours: number }>;
    };
    teamSummary: TeamAnalyticsSummary;
    reports: {
      items: ReportLineItem[];
      total: number;
      page: number;
      pageSize: number;
    };
    options: {
      projects: Array<{ id: string; name: string; status: ProjectStatus; categoryId: string }>;
      users: Array<{ id: string; name: string }>;
      departments: Array<{ id: string; name: string }>;
      categories: Array<{ id: string; name: string }>;
    };
  };
  teamWorkload: TeamWorkloadRow[];
  initialTab?: string;
  userRole: SystemRole;
};

export function AnalyticsDashboard({
  initialData,
  teamWorkload = [],
  initialTab = "overview",
  userRole,
}: AnalyticsDashboardProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const weekRange = getWeekRange();
  const [isPending, startTransition] = useTransition();

  const [startDate, setStartDate] = useState(
    searchParams.get("startDate") ?? formatDate(weekRange.start),
  );
  const [endDate, setEndDate] = useState(
    searchParams.get("endDate") ?? formatDate(weekRange.end),
  );
  const [projectId, setProjectId] = useState(searchParams.get("projectId") ?? "all");
  const [userId, setUserId] = useState(searchParams.get("userId") ?? "all");
  const [departmentId, setDepartmentId] = useState(searchParams.get("departmentId") ?? "all");
  const [categoryId, setCategoryId] = useState(searchParams.get("categoryId") ?? "all");
  const [projectStatus, setProjectStatus] = useState(searchParams.get("projectStatus") ?? "all");
  const [tab, setTab] = useState(initialTab);

  const { summary, teamSummary, reports, options } = initialData;

  const projectFilterItems = useMemo(
    () =>
      mergeSelectItems(
        { all: "全部项目" },
        buildSelectItems(options.projects.map((project) => [project.id, project.name])),
      ),
    [options.projects],
  );

  const userFilterItems = useMemo(
    () =>
      mergeSelectItems(
        { all: "全部人员" },
        buildSelectItems(options.users.map((user) => [user.id, user.name])),
      ),
    [options.users],
  );

  const departmentFilterItems = useMemo(
    () =>
      mergeSelectItems(
        { all: "全部部门" },
        buildSelectItems(options.departments.map((d) => [d.id, d.name])),
      ),
    [options.departments],
  );

  const categoryFilterItems = useMemo(
    () =>
      mergeSelectItems(
        { all: "全部分类" },
        buildSelectItems(options.categories.map((c) => [c.id, c.name])),
      ),
    [options.categories],
  );

  const projectStatusFilterItems = useMemo(
    () =>
      mergeSelectItems(
        { all: "全部状态" },
        buildSelectItems(
          Object.entries(PROJECT_STATUS_LABELS).map(([value, label]) => [value, label]),
        ),
      ),
    [],
  );

  const exportUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    if (projectId !== "all") params.set("projectId", projectId);
    if (userId !== "all") params.set("userId", userId);
    if (departmentId !== "all") params.set("departmentId", departmentId);
    if (categoryId !== "all") params.set("categoryId", categoryId);
    if (projectStatus !== "all") params.set("projectStatus", projectStatus);
    return `/api/export/reports?${params.toString()}`;
  }, [startDate, endDate, projectId, userId, departmentId, categoryId, projectStatus]);

  function applyFilters() {
    startTransition(() => {
      const params = new URLSearchParams();
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
      if (projectId !== "all") params.set("projectId", projectId);
      if (userId !== "all") params.set("userId", userId);
      if (departmentId !== "all") params.set("departmentId", departmentId);
      if (categoryId !== "all") params.set("categoryId", categoryId);
      if (projectStatus !== "all") params.set("projectStatus", projectStatus);
      if (tab !== "overview") params.set("tab", tab);
      router.push(`/analytics?${params.toString()}`);
    });
  }

  function handleDeleteReportItem(itemId: string, label: string) {
    if (!window.confirm(`确定删除这条日报明细吗？\n${label}`)) return;

    startTransition(async () => {
      const result = await adminDeleteReportItem(itemId);
      toast[result.success ? "success" : "error"](result.message);
      if (result.success) {
        applyFilters();
      }
    });
  }

  function handleTabChange(value: string) {
    setTab(value);
    startTransition(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
      if (projectId !== "all") params.set("projectId", projectId);
      else params.delete("projectId");
      if (userId !== "all") params.set("userId", userId);
      else params.delete("userId");
      if (departmentId !== "all") params.set("departmentId", departmentId);
      else params.delete("departmentId");
      if (categoryId !== "all") params.set("categoryId", categoryId);
      else params.delete("categoryId");
      if (projectStatus !== "all") params.set("projectStatus", projectStatus);
      else params.delete("projectStatus");
      if (value === "overview") {
        params.delete("tab");
      } else {
        params.set("tab", value);
      }
      router.push(`/analytics?${params.toString()}`);
    });
  }

  const dateFilterRow = (
    <div className="flex w-full flex-wrap items-end gap-3">
      <div className="space-y-1.5 min-w-[140px]">
        <Label htmlFor="toolbar-start" className="text-xs text-muted-foreground">
          开始日期
        </Label>
        <Input
          id="toolbar-start"
          type="date"
          value={startDate}
          onChange={(event) => setStartDate(event.target.value)}
          className="h-9"
        />
      </div>
      <div className="space-y-1.5 min-w-[140px]">
        <Label htmlFor="toolbar-end" className="text-xs text-muted-foreground">
          结束日期
        </Label>
        <Input
          id="toolbar-end"
          type="date"
          value={endDate}
          onChange={(event) => setEndDate(event.target.value)}
          className="h-9"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2 pb-0.5">
        <Button size="sm" onClick={applyFilters} disabled={isPending}>
          查询
        </Button>
        <a href={exportUrl}>
          <Button size="sm" variant="outline">
            导出
          </Button>
        </a>
        <AiAssistantSheet startDate={startDate} endDate={endDate} />
      </div>
    </div>
  );

  const dimensionFilterRow = (
    <div className="flex w-full flex-wrap items-end gap-3">
      <div className="space-y-1.5 min-w-[140px]">
        <Label className="text-xs text-muted-foreground">项目</Label>
        <Select
          value={projectId}
          items={projectFilterItems}
          onValueChange={setSelectValue(setProjectId)}
        >
          <SelectTrigger className="h-9 w-full">
            <LabeledSelectValue items={projectFilterItems} placeholder="全部项目" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部项目</SelectItem>
            {options.projects.map((project) => (
              <SelectItem key={project.id} value={project.id}>
                {project.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5 min-w-[120px]">
        <Label className="text-xs text-muted-foreground">人员</Label>
        <Select
          value={userId}
          items={userFilterItems}
          onValueChange={setSelectValue(setUserId)}
        >
          <SelectTrigger className="h-9 w-full">
            <LabeledSelectValue items={userFilterItems} placeholder="全部人员" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部人员</SelectItem>
            {options.users.map((user) => (
              <SelectItem key={user.id} value={user.id}>
                {user.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5 min-w-[120px]">
        <Label className="text-xs text-muted-foreground">部门</Label>
        <Select
          value={departmentId}
          items={departmentFilterItems}
          onValueChange={setSelectValue(setDepartmentId)}
        >
          <SelectTrigger className="h-9 w-full">
            <LabeledSelectValue items={departmentFilterItems} placeholder="全部部门" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部部门</SelectItem>
            {options.departments.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5 min-w-[120px]">
        <Label className="text-xs text-muted-foreground">项目分类</Label>
        <Select
          value={categoryId}
          items={categoryFilterItems}
          onValueChange={setSelectValue(setCategoryId)}
        >
          <SelectTrigger className="h-9 w-full">
            <LabeledSelectValue items={categoryFilterItems} placeholder="全部分类" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部分类</SelectItem>
            {options.categories.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5 min-w-[120px]">
        <Label className="text-xs text-muted-foreground">项目状态</Label>
        <Select
          value={projectStatus}
          items={projectStatusFilterItems}
          onValueChange={setSelectValue(setProjectStatus)}
        >
          <SelectTrigger className="h-9 w-full">
            <LabeledSelectValue items={projectStatusFilterItems} placeholder="全部状态" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部状态</SelectItem>
            {Object.entries(PROJECT_STATUS_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <Tabs value={tab} onValueChange={handleTabChange} className="flex w-full flex-col gap-4">
        <div className="sticky top-0 z-10 -mx-4 space-y-4 border-b bg-background/95 px-4 pb-4 backdrop-blur supports-backdrop-filter:bg-background/80 sm:-mx-6 sm:px-6">
          <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-muted/60 p-1 md:hidden">
            <TabsTrigger
              value="overview"
              className="rounded-md data-active:bg-background data-active:text-primary data-active:shadow-sm"
            >
              汇总图表
            </TabsTrigger>
            <TabsTrigger
              value="team"
              className="rounded-md data-active:bg-background data-active:text-primary data-active:shadow-sm"
            >
              团队负荷
            </TabsTrigger>
            <TabsTrigger
              value="team-stats"
              className="rounded-md data-active:bg-background data-active:text-primary data-active:shadow-sm"
            >
              团队统计
            </TabsTrigger>
            <TabsTrigger
              value="details"
              className="rounded-md data-active:bg-background data-active:text-primary data-active:shadow-sm"
            >
              明细筛选
            </TabsTrigger>
          </TabsList>

          <div className="w-full space-y-3">
            {dateFilterRow}
            {dimensionFilterRow}
          </div>
        </div>

        <TabsContent value="overview" className="mt-0 w-full space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  筛选区间总工时
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold">{summary.totalHours} 小时</p>
                <p className="mt-1 text-xs text-muted-foreground">仅统计正常工作工时</p>
              </CardContent>
            </Card>
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="text-sm font-medium text-muted-foreground">人均工时</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold">{summary.averageHoursPerPerson} 小时</p>
              </CardContent>
            </Card>
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="text-sm font-medium text-muted-foreground">活跃项目数</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold">{summary.activeProjectCount}</p>
              </CardContent>
            </Card>
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="text-sm font-medium text-muted-foreground">本周未全填人数</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold">{summary.unfilledCount}</p>
              </CardContent>
            </Card>
          </div>

          {summary.unfilledUsers.length > 0 ? (
            <Card className="border-l-4 border-l-amber-500 shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">本周未完整填报人员</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {summary.unfilledUsers.map((user) => (
                  <StatusBadge
                    key={user.id}
                    tone="warning"
                    label={`${user.name}${user.departmentName ? `（${user.departmentName}）` : ""}`}
                  />
                ))}
              </CardContent>
            </Card>
          ) : null}

          <div className="grid gap-4 xl:grid-cols-2">
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">各项目工时占比</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.projectHours}
                      dataKey="hours"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={90}
                      label={(entry) => entry.name}
                    >
                      {summary.projectHours.map((entry, index) => (
                        <Cell key={entry.name} fill={getChartColor(index)} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => [`${value} 小时`, "工时"]} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">按部门汇总</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.departmentHours}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="department" />
                    <YAxis />
                    <Tooltip formatter={(value) => [`${value} 小时`, "工时"]} />
                    <Bar dataKey="hours" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">按人员汇总</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.userHours}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip formatter={(value) => [`${value} 小时`, "工时"]} />
                    <Bar dataKey="hours" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">工时趋势</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={summary.trend}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip formatter={(value) => [`${value} 小时`, "工时"]} />
                    <Line
                      type="monotone"
                      dataKey="hours"
                      stroke="var(--chart-3)"
                      strokeWidth={2}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="team" className="mt-0 w-full">
          <TeamWorkloadPanel rows={teamWorkload} />
        </TabsContent>

        <TabsContent value="team-stats" className="mt-0 w-full space-y-6">
          {teamSummary.departmentLabel ? (
            <p className="text-sm text-muted-foreground">
              {userRole === SystemRole.LEADER
                ? `团队统计（含下属 ${teamSummary.teamSize} 人）`
                : "全公司团队统计"}
              {teamSummary.departmentLabel ? ` · 所属部门：${teamSummary.departmentLabel}` : ""}
            </p>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="text-sm font-medium text-muted-foreground">团队人数</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold">{teamSummary.teamSize}</p>
              </CardContent>
            </Card>
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="text-sm font-medium text-muted-foreground">团队总工时</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold">{teamSummary.totalHours} 小时</p>
              </CardContent>
            </Card>
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="text-sm font-medium text-muted-foreground">人均工时</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold">{teamSummary.averageHoursPerPerson} 小时</p>
              </CardContent>
            </Card>
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="text-sm font-medium text-muted-foreground">填报完成率</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold">
                  {Math.round(teamSummary.fillRate * 100)}%
                </p>
              </CardContent>
            </Card>
          </div>

          {teamSummary.unfilledUsers.length > 0 ? (
            <Card className="border-l-4 border-l-amber-500 shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">未完整填报成员</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {teamSummary.unfilledUsers.map((user) => (
                  <StatusBadge
                    key={user.id}
                    tone="warning"
                    label={`${user.name}${user.departmentName ? `（${user.departmentName}）` : ""}`}
                  />
                ))}
              </CardContent>
            </Card>
          ) : null}

          <div className="grid gap-4 xl:grid-cols-2">
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">成员工时</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={teamSummary.memberHours}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip formatter={(value) => [`${value} 小时`, "工时"]} />
                    <Bar dataKey="hours" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">团队项目分布</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={teamSummary.projectHours}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip formatter={(value) => [`${value} 小时`, "工时"]} />
                    <Bar dataKey="hours" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {teamSummary.departmentHours.length > 0 ? (
              <Card className="shadow-sm xl:col-span-2">
                <CardHeader>
                  <CardTitle className="text-base">部门工时分布</CardTitle>
                </CardHeader>
                <CardContent className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={teamSummary.departmentHours}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="department" />
                      <YAxis />
                      <Tooltip formatter={(value) => [`${value} 小时`, "工时"]} />
                      <Bar dataKey="hours" fill="var(--chart-3)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            ) : null}
          </div>
        </TabsContent>

        <TabsContent value="details" className="mt-0 w-full">
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="text-base">明细列表</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>人员</TableHead>
                      <TableHead>部门</TableHead>
                      <TableHead>日期</TableHead>
                      <TableHead>工作状态</TableHead>
                      <TableHead>项目名称</TableHead>
                      <TableHead>项目编号</TableHead>
                      <TableHead>项目分类</TableHead>
                      <TableHead>项目状态</TableHead>
                      <TableHead>项目负责人</TableHead>
                      <TableHead>工时</TableHead>
                      <TableHead>代填人</TableHead>
                      <TableHead>工作内容</TableHead>
                      {userRole === SystemRole.SUPER_ADMIN ? (
                        <TableHead className="text-right">操作</TableHead>
                      ) : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reports.items.map((report) => (
                      <TableRow key={report.id}>
                        <TableCell>{report.user.name}</TableCell>
                        <TableCell>{report.user.departmentName ?? "-"}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {formatDate(report.date)}
                            {report.isLate ? (
                              <Badge variant="outline" className="text-amber-600">
                                迟交
                              </Badge>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell>{report.workStatusName}</TableCell>
                        <TableCell>{report.project.name}</TableCell>
                        <TableCell>{report.project.code ?? "-"}</TableCell>
                        <TableCell>{report.project.categoryName}</TableCell>
                        <TableCell>{PROJECT_STATUS_LABELS[report.project.status]}</TableCell>
                        <TableCell>{report.project.leaderName}</TableCell>
                        <TableCell>{report.hours} 小时</TableCell>
                        <TableCell>{report.filledByName ?? "-"}</TableCell>
                        <TableCell className="max-w-md whitespace-pre-wrap">{report.content}</TableCell>
                        {userRole === SystemRole.SUPER_ADMIN ? (
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={isPending}
                              onClick={() =>
                                handleDeleteReportItem(
                                  report.id,
                                  `${report.user.name} ${formatDate(report.date)} ${report.project.name}`,
                                )
                              }
                            >
                              删除
                            </Button>
                          </TableCell>
                        ) : null}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <p className="text-sm text-muted-foreground">
                共 {reports.total} 条记录，当前第 {reports.page} 页
                {userRole === SystemRole.SUPER_ADMIN ? " · 管理员可删除单条明细" : ""}
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
