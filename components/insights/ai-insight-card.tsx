"use client";

import { useState, useTransition } from "react";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/actions/users";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type AiInsightCardProps = {
  title: string;
  description?: string;
  initialContent?: string | null;
  onGenerate: (force?: boolean) => Promise<ActionResult & { content?: string }>;
};

export function AiInsightCard({
  title,
  description,
  initialContent,
  onGenerate,
}: AiInsightCardProps) {
  const [content, setContent] = useState(initialContent ?? "");
  const [isPending, startTransition] = useTransition();

  function handleGenerate(force = false) {
    startTransition(async () => {
      const result = await onGenerate(force);
      toast[result.success ? "success" : "error"](result.message);
      if (result.success && result.content) {
        setContent(result.content);
      }
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
          {description ? (
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
        <div className="flex shrink-0 gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={() => handleGenerate(false)}
          >
            <Sparkles className="mr-1 h-4 w-4" />
            {content ? "刷新" : "生成"}
          </Button>
          {content ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={isPending}
              onClick={() => handleGenerate(true)}
            >
              强制重新生成
            </Button>
          ) : null}
        </div>
      </CardHeader>
      <CardContent>
        {content ? (
          <div className="prose prose-sm max-w-none whitespace-pre-wrap dark:prose-invert">
            {content}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            点击「生成」获取 AI 分析。未配置 DEEPSEEK_API_KEY 时将提示错误。
          </p>
        )}
      </CardContent>
    </Card>
  );
}
