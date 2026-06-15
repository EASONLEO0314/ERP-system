"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, ClipboardList } from "lucide-react";
import type { LoginTodoItem } from "@/lib/actions/todos";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/ui/status-badge";

const SESSION_KEY = "login-todos-dismissed";

type LoginTodoDialogProps = {
  todos: LoginTodoItem[];
};

function levelTone(level: LoginTodoItem["level"]) {
  if (level === "danger") return "danger" as const;
  if (level === "warning") return "warning" as const;
  return "info" as const;
}

export function LoginTodoDialog({ todos }: LoginTodoDialogProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (todos.length === 0) return;
    if (sessionStorage.getItem(SESSION_KEY) === "1") return;
    setOpen(true);
  }, [todos.length]);

  function handleDismiss() {
    sessionStorage.setItem(SESSION_KEY, "1");
    setOpen(false);
  }

  if (todos.length === 0) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="border-l-4 border-l-primary sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-primary" />
            待办提醒
          </DialogTitle>
          <DialogDescription>
            您有 {todos.length} 项待处理事项，建议优先完成。
          </DialogDescription>
        </DialogHeader>

        <ul className="max-h-80 space-y-3 overflow-y-auto pr-1">
          {todos.map((todo) => (
            <li
              key={todo.id}
              className="rounded-lg border border-l-4 bg-muted/20 p-3"
              style={{
                borderLeftColor:
                  todo.level === "danger"
                    ? "var(--color-red-500, #ef4444)"
                    : todo.level === "warning"
                      ? "var(--color-amber-500, #f59e0b)"
                      : "var(--color-primary)",
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {todo.level === "danger" ? (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
                    ) : todo.level === "warning" ? (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                    )}
                    <p className="font-medium">{todo.title}</p>
                    <StatusBadge
                      label={
                        todo.type === "unfilled_report"
                          ? "日报"
                          : todo.type === "pending_review"
                            ? "工时"
                            : todo.type === "work_issue"
                              ? "问题"
                              : "汇总"
                      }
                      tone={levelTone(todo.level)}
                    />
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{todo.description}</p>
                </div>
                <Link href={todo.href}>
                  <Button size="sm" variant="outline" type="button">
                    处理
                  </Button>
                </Link>
              </div>
            </li>
          ))}
        </ul>

        <DialogFooter>
          <Button variant="outline" onClick={handleDismiss}>
            稍后处理
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function LoginTodoProvider({ todos }: LoginTodoDialogProps) {
  return <LoginTodoDialog todos={todos} />;
}
