"use client";

import { LoginTodoProvider } from "@/components/alerts/login-todo-dialog";
import type { LoginTodoItem } from "@/lib/actions/todos";

type DashboardAlertsProps = {
  todos: LoginTodoItem[];
  todoCount: number;
};

export function DashboardAlerts({ todos, todoCount }: DashboardAlertsProps) {
  return (
    <>
      <LoginTodoProvider todos={todos} />
      <span data-todo-count={todoCount} className="hidden" aria-hidden />
    </>
  );
}
