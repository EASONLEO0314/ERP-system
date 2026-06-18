"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Sparkles, Send } from "lucide-react";
import { toast } from "sonner";
import { generateAdminWeeklyDigest } from "@/lib/actions/ai";
import {
  createChatSession,
  getChatSession,
  sendChatMessage,
  type ChatMessageDTO,
} from "@/lib/actions/ai-chat";
import { Button } from "@/components/ui/button";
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { buildSelectItems, setSelectValue } from "@/lib/utils";

type AiAssistantSheetProps = {
  startDate?: string;
  endDate?: string;
};

const RANGE_ITEMS = buildSelectItems([
  ["week", "本周"],
  ["month", "本月"],
  ["all", "近90天摘要"],
  ["custom", "自定义区间"],
] as [string, string][]);

export function AiAssistantSheet({ startDate, endDate }: AiAssistantSheetProps) {
  const [open, setOpen] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageDTO[]>([]);
  const [input, setInput] = useState("");
  const [range, setRange] = useState<string>("week");
  const [customStart, setCustomStart] = useState(startDate ?? "");
  const [customEnd, setCustomEnd] = useState(endDate ?? "");
  const [isPending, startTransition] = useTransition();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isPending]);

  async function ensureSession() {
    if (sessionId) return sessionId;
    const result = await createChatSession();
    if (result.success && result.sessionId) {
      setSessionId(result.sessionId);
      return result.sessionId;
    }
    throw new Error(result.message);
  }

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next && !sessionId) {
      startTransition(async () => {
        try {
          const id = await ensureSession();
          const session = await getChatSession(id);
          if (session) {
            setMessages(session.messages.filter((m) => m.role !== "system"));
          }
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "初始化失败");
        }
      });
    }
  }

  function handleSend(text?: string) {
    const message = (text ?? input).trim();
    if (!message) return;

    startTransition(async () => {
      try {
        const sid = await ensureSession();
        setMessages((prev) => [
          ...prev,
          {
            id: `temp-${Date.now()}`,
            role: "user",
            content: message,
            createdAt: new Date(),
          },
        ]);
        setInput("");

        const result = await sendChatMessage({
          sessionId: sid,
          message,
          range: range as "week" | "month" | "all" | "custom",
          startDate: range === "custom" ? customStart : undefined,
          endDate: range === "custom" ? customEnd : undefined,
        });

        if (!result.success) {
          toast.error(result.message);
          return;
        }

        if (result.sessionId) setSessionId(result.sessionId);
        if (result.content) {
          setMessages((prev) => [
            ...prev,
            {
              id: `assistant-${Date.now()}`,
              role: "assistant",
              content: result.content!,
              createdAt: new Date(),
            },
          ]);
        }

        const session = await getChatSession(result.sessionId ?? sid);
        if (session) {
          setMessages(session.messages.filter((m) => m.role !== "system"));
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "发送失败");
      }
    });
  }

  function handleWeeklyDigest() {
    startTransition(async () => {
      const result = await generateAdminWeeklyDigest(false);
      if (!result.success || !result.content) {
        toast.error(result.message);
        return;
      }
      toast.success("本周摘要已生成");
      setMessages((prev) => [
        ...prev,
        {
          id: `digest-${Date.now()}`,
          role: "assistant",
          content: result.content!,
          createdAt: new Date(),
        },
      ]);
    });
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger
        render={<Button variant="outline" size="sm" className="gap-1.5 shrink-0" />}
      >
        <Sparkles className="h-4 w-4" />
        AI 助手
      </SheetTrigger>
      <SheetContent side="right" className="flex w-full flex-col sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>AI 团队助手</SheetTitle>
          <SheetDescription>
            基于团队全局工作数据进行多轮分析对话
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-3 border-b px-4 pb-4">
          <div className="space-y-2">
            <Label>分析范围</Label>
            <Select value={range} items={RANGE_ITEMS} onValueChange={setSelectValue(setRange)}>
              <SelectTrigger className="w-full">
                <LabeledSelectValue items={RANGE_ITEMS} placeholder="选择范围" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="week">本周</SelectItem>
                <SelectItem value="month">本月</SelectItem>
                <SelectItem value="all">近90天摘要</SelectItem>
                <SelectItem value="custom">自定义区间</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {range === "custom" ? (
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">开始</Label>
                <Input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">结束</Label>
                <Input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
              </div>
            </div>
          ) : null}
          <Button
            variant="secondary"
            size="sm"
            className="w-full"
            disabled={isPending}
            onClick={handleWeeklyDigest}
          >
            一键生成本周管理摘要
          </Button>
        </div>

        <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
          {messages.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              可询问团队工时、项目进展、负荷分布等问题。例如：「本月哪些项目工时最高？」
            </p>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={
                  msg.role === "user"
                    ? "ml-8 rounded-lg bg-primary/10 px-3 py-2 text-sm"
                    : "mr-4 rounded-lg bg-muted px-3 py-2 text-sm whitespace-pre-wrap"
                }
              >
                {msg.content}
              </div>
            ))
          )}
          {isPending ? (
            <p className="text-sm text-muted-foreground">思考中…</p>
          ) : null}
        </div>

        <div className="flex gap-2 border-t p-4">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="输入问题…"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            disabled={isPending}
          />
          <Button size="icon" onClick={() => handleSend()} disabled={isPending || !input.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
