"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  getFillableProjects,
  getReportByDate,
  getReportFormContext,
  getYesterdayReportDraft,
  submitReport,
  updateReport,
  type ProxyFillableUser,
  type WorkStatusOption,
} from "@/lib/actions/reports";
import { generateReportDraft } from "@/lib/actions/ai";
import { formatDate } from "@/lib/dates";
import { buildSelectItems, setSelectValue } from "@/lib/utils";
import { mapDbItemToInput, validateReportItemsClient } from "@/lib/report-validation";
import {
  ReportItemsEditor,
  createEmptyItem,
  draftsToInputs,
  inputsToDrafts,
  type ProjectOption,
  type ReportItemDraft,
} from "@/components/reports/report-items-editor";
import { Button } from "@/components/ui/button";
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

type ReportFormConfig = {
  minDate: string;
  maxDate: string;
  dateLocked: boolean;
  backfillDays: number;
};

type ReportFormProps = {
  projects: ProjectOption[];
  workStatuses: WorkStatusOption[];
  proxyUsers: ProxyFillableUser[];
  formConfig: ReportFormConfig;
  userName: string;
  departmentName: string | null;
  actorUserId: string;
};

export function ReportForm({
  projects: initialProjects,
  workStatuses,
  proxyUsers,
  formConfig,
  userName: initialUserName,
  departmentName: initialDepartmentName,
  actorUserId,
}: ReportFormProps) {
  const today = formatDate(new Date());
  const [date, setDate] = useState(today);
  const [targetUserId, setTargetUserId] = useState(actorUserId);
  const [projects, setProjects] = useState(initialProjects);
  const [userName, setUserName] = useState(initialUserName);
  const [departmentName, setDepartmentName] = useState(initialDepartmentName);
  const [items, setItems] = useState<ReportItemDraft[]>([
    createEmptyItem(initialProjects, workStatuses, 0),
  ]);
  const [existingReportId, setExistingReportId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isCheckingDate, startCheckingDate] = useTransition();
  const [isCopying, startCopying] = useTransition();
  const [isAiDrafting, startAiDrafting] = useTransition();
  const [isLoadingTarget, startLoadingTarget] = useTransition();

  const isEditMode = !!existingReportId;
  const isProxy = targetUserId !== actorUserId;
  useEffect(() => {
    if (projects.length === 0) return;
    setItems((current) =>
      current.map((item) =>
        item.projectId && projects.some((p) => p.id === item.projectId)
          ? item
          : { ...item, projectId: projects[0].id },
      ),
    );
  }, [projects]);

  useEffect(() => {
    if (!targetUserId) return;

    startLoadingTarget(async () => {
      const [nextProjects, context] = await Promise.all([
        getFillableProjects(targetUserId),
        getReportFormContext(targetUserId),
      ]);
      setProjects(nextProjects);
      setUserName(context.userName);
      setDepartmentName(context.departmentName);
    });
  }, [targetUserId]);

  useEffect(() => {
    if (!date || !targetUserId || projects.length === 0) return;

    startCheckingDate(async () => {
      const existing = await getReportByDate(date, targetUserId);
      if (existing) {
        setExistingReportId(existing.id);
        setItems(
          inputsToDrafts(
            existing.items.map((item) => mapDbItemToInput(item)),
            projects,
            workStatuses,
          ),
        );
      } else {
        setExistingReportId(null);
        setItems([createEmptyItem(projects, workStatuses, 0)]);
      }
    });
  }, [date, targetUserId, projects, workStatuses]);

  function handleCopyYesterday() {
    startCopying(async () => {
      const draft = await getYesterdayReportDraft(targetUserId);
      if (!draft) {
        toast.error("昨天没有日报可复制");
        return;
      }

      setItems(inputsToDrafts(draft.items, projects, workStatuses));
      toast.success("已复制昨天的明细，请修改后提交");
    });
  }

  function handleAiDraft() {
    startAiDrafting(async () => {
      const result = await generateReportDraft();
      if (!result.success || !result.items) {
        toast.error(result.message);
        return;
      }
      setItems(inputsToDrafts(result.items, projects, workStatuses));
      toast.success("AI 草稿已填充，请核对工时与内容后提交");
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const payload = {
      date,
      targetUserId: isProxy ? targetUserId : undefined,
      items: draftsToInputs(items),
    };

    const clientError = validateReportItemsClient(payload.items, workStatuses);
    if (clientError) {
      toast.error(clientError);
      return;
    }

    startTransition(async () => {
      const result = isEditMode
        ? await updateReport({ id: existingReportId!, ...payload })
        : await submitReport(payload);

      toast[result.success ? "success" : "error"](result.message);

      if (result.success && !isEditMode) {
        const existing = await getReportByDate(date, targetUserId);
        if (existing) {
          setExistingReportId(existing.id);
        }
      }
    });
  }

  const proxyUserItems = buildSelectItems([
    [actorUserId, "本人"] as [string, string],
    ...proxyUsers.map((u) => [u.id, `${u.name}（代填）`] as [string, string]),
  ]);

  if (projects.length === 0 && !isLoadingTarget) {
    return (
      <Card className="mx-4 max-w-2xl sm:mx-6">
        <CardContent className="py-10 text-center text-muted-foreground">
          {isProxy
            ? "该成员当前没有可填报的活跃项目。"
            : "您当前没有可填报的活跃项目，请联系项目负责人分配。"}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mx-4 max-w-2xl sm:mx-6">
      <CardHeader>
        <CardTitle>
          {isEditMode ? "编辑日报" : isProxy ? "代填日报" : "填写日报"}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          每人每天一份日报，可包含多个项目明细
          {isEditMode ? (
            <>
              。正在编辑 {date} 的记录，
              <Link href="/reports/mine" className="ml-1 underline">
                查看全部
              </Link>
            </>
          ) : null}
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          {proxyUsers.length > 0 ? (
            <div className="space-y-2">
              <Label>填报对象</Label>
              <Select
                value={targetUserId}
                items={proxyUserItems}
                onValueChange={setSelectValue(setTargetUserId)}
                disabled={isPending || isCheckingDate || isLoadingTarget}
              >
                <SelectTrigger className="h-11 w-full sm:h-10">
                  <LabeledSelectValue
                    items={proxyUserItems}
                    placeholder="选择填报对象"
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={actorUserId}>本人</SelectItem>
                  {proxyUsers.map((user) => (
                    <SelectItem key={user.id} value={user.id}>
                      {user.name}（代填）
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="date">工作日期</Label>
            <Input
              id="date"
              type="date"
              value={date}
              min={formConfig.minDate}
              max={formConfig.maxDate}
              readOnly={formConfig.dateLocked}
              onChange={(event) => setDate(event.target.value)}
              required
              className="h-11 text-base sm:h-10"
            />
            {formConfig.dateLocked ? (
              <p className="text-xs text-muted-foreground">当前仅允许填报今天</p>
            ) : (
              <p className="text-xs text-muted-foreground">
                可选择 {formConfig.minDate} 至 {formConfig.maxDate}
              </p>
            )}
          </div>

          {!isEditMode ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isCopying || isCheckingDate || isLoadingTarget}
                onClick={handleCopyYesterday}
              >
                {isCopying ? "复制中..." : "复制昨天的明细"}
              </Button>
              {!isProxy ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isAiDrafting || isCheckingDate || isLoadingTarget}
                  onClick={handleAiDraft}
                >
                  <Sparkles className="mr-2 h-4 w-4" />
                  {isAiDrafting ? "生成中..." : "AI 生成草稿"}
                </Button>
              ) : null}
            </div>
          ) : null}

          <ReportItemsEditor
            items={items}
            projects={projects}
            workStatuses={workStatuses}
            userName={userName}
            departmentName={departmentName}
            disabled={isPending || isCheckingDate || isLoadingTarget}
            onChange={setItems}
          />

          <Button
            type="submit"
            disabled={isPending || isCheckingDate || isLoadingTarget}
            className="h-11 w-full text-base sm:w-auto"
          >
            {isPending ? "提交中..." : isEditMode ? "保存修改" : "提交日报"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
