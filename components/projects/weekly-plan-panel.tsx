"use client";

import { useEffect, useState, useTransition } from "react";
import { addWeeks } from "date-fns";
import { toast } from "sonner";
import {
  getWeeklyPlan,
  upsertWeeklyPlan,
} from "@/lib/actions/weekly-plans";
import { formatWeekStart } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type WeeklyPlanPanelProps = {
  projectId: string;
  projectName: string;
  members: Array<{ id: string; name: string; departmentName: string | null }>;
  fillableProjects: Array<{ id: string; name: string; code: string | null }>;
  canManage: boolean;
};

type MemberOverrideDraft = {
  userId: string;
  userName: string;
  projectIds: string[];
  note: string;
};

type FocusItemDraft = {
  sort: number;
  focusNote: string;
};

export function WeeklyPlanPanel({
  projectId,
  projectName,
  members,
  fillableProjects,
  canManage,
}: WeeklyPlanPanelProps) {
  const defaultWeek = formatWeekStart(addWeeks(new Date(), 1));
  const [weekStart, setWeekStart] = useState(defaultWeek);
  const [note, setNote] = useState("");
  const [items, setItems] = useState<FocusItemDraft[]>([
    { sort: 0, focusNote: `${projectName} 本周推进` },
  ]);
  const [overrides, setOverrides] = useState<MemberOverrideDraft[]>([]);
  const [isPending, startTransition] = useTransition();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    startTransition(async () => {
      const plan = await getWeeklyPlan(projectId, weekStart);
      if (plan) {
        setNote(plan.note ?? "");
        setItems(
          plan.items.length > 0
            ? plan.items.map((item) => ({
                sort: item.sort,
                focusNote: item.focusNote ?? "",
              }))
            : [{ sort: 0, focusNote: `${projectName} 本周推进` }],
        );
        setOverrides(
          plan.memberOverrides.map((override) => ({
            userId: override.userId,
            userName: override.userName,
            projectIds: override.projectIds.length > 0 ? override.projectIds : [projectId],
            note: override.note ?? "",
          })),
        );
      } else {
        setNote("");
        setItems([{ sort: 0, focusNote: `${projectName} 本周推进` }]);
        setOverrides(
          members.map((member) => ({
            userId: member.id,
            userName: member.name,
            projectIds: [projectId],
            note: "",
          })),
        );
      }
      setLoading(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, weekStart]);

  function toggleMemberProject(userId: string, projectIdToToggle: string) {
    setOverrides((current) =>
      current.map((override) => {
        if (override.userId !== userId) return override;
        const has = override.projectIds.includes(projectIdToToggle);
        const nextIds = has
          ? override.projectIds.filter((id) => id !== projectIdToToggle)
          : [...override.projectIds, projectIdToToggle];
        return {
          ...override,
          projectIds: nextIds.length > 0 ? nextIds : [projectId],
        };
      }),
    );
  }

  function handleSave() {
    startTransition(async () => {
      const result = await upsertWeeklyPlan({
        projectId,
        weekStart,
        note,
        items: items.map((item, index) => ({
          sort: index,
          focusNote: item.focusNote,
        })),
        memberOverrides: overrides.map((override) => ({
          userId: override.userId,
          projectIds: override.projectIds,
          note: override.note || undefined,
        })),
      });
      toast[result.success ? "success" : "error"](result.message);
    });
  }

  if (!canManage) {
    return (
      <Card className="border-l-4 border-l-primary">
        <CardHeader>
          <CardTitle className="text-base">本周计划</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">请联系项目负责人查看或安排周计划。</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-l-4 border-l-primary">
      <CardHeader>
        <CardTitle className="text-base">本周计划</CardTitle>
        <p className="text-sm text-muted-foreground">
          安排成员下周要推进的项目，填报时将优先展示这些项目。
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="weekStart">目标周（周一）</Label>
          <Input
            id="weekStart"
            type="date"
            value={weekStart}
            onChange={(e) => setWeekStart(e.target.value)}
            disabled={isPending || loading}
          />
        </div>

        <div className="space-y-2">
          <Label>本周推进说明</Label>
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="描述本周项目推进重点"
            rows={3}
            disabled={isPending || loading}
          />
        </div>

        <div className="space-y-2">
          <Label>推进条目</Label>
          {items.map((item, index) => (
            <div key={index} className="flex gap-2">
              <Input
                value={item.focusNote}
                onChange={(e) =>
                  setItems((current) =>
                    current.map((row, i) =>
                      i === index ? { ...row, focusNote: e.target.value } : row,
                    ),
                  )
                }
                disabled={isPending || loading}
              />
              {items.length > 1 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setItems((current) => current.filter((_, i) => i !== index))}
                >
                  删除
                </Button>
              ) : null}
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={() => setItems((current) => [...current, { sort: current.length, focusNote: "" }])}
          >
            添加条目
          </Button>
        </div>

        <div className="space-y-3">
          <Label>成员项目分配</Label>
          {overrides.map((override) => (
            <div key={override.userId} className="rounded-lg border bg-muted/20 p-3">
              <p className="font-medium">{override.userName}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {fillableProjects.map((project) => {
                  const selected = override.projectIds.includes(project.id);
                  return (
                    <Button
                      key={project.id}
                      type="button"
                      size="sm"
                      variant={selected ? "default" : "outline"}
                      onClick={() => toggleMemberProject(override.userId, project.id)}
                      disabled={isPending || loading}
                    >
                      {project.name}
                    </Button>
                  );
                })}
              </div>
              <Input
                className="mt-2"
                value={override.note}
                onChange={(e) =>
                  setOverrides((current) =>
                    current.map((row) =>
                      row.userId === override.userId ? { ...row, note: e.target.value } : row,
                    ),
                  )
                }
                placeholder="成员备注（可选）"
                disabled={isPending || loading}
              />
            </div>
          ))}
        </div>

        <Button onClick={handleSave} disabled={isPending || loading}>
          {isPending ? "保存中..." : "保存周计划"}
        </Button>
      </CardContent>
    </Card>
  );
}
