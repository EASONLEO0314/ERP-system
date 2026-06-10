"use client";

import { useEffect } from "react";
import { AppErrorPanel } from "@/components/auth/app-error-panel";

function isAuthRelatedError(error: Error) {
  const message = error.message ?? "";
  return (
    message.includes("登录已失效") ||
    message.includes("请先登录") ||
    message === "UNAUTHORIZED" ||
    (error as Error & { code?: string }).code === "UNAUTHORIZED"
  );
}

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string; code?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[dashboard error]", error.digest ?? error.message);
  }, [error]);

  const authError = isAuthRelatedError(error);

  return (
    <AppErrorPanel
      title={authError ? "登录状态已失效" : "页面加载失败"}
      description={
        authError
          ? "当前浏览器中的登录信息已过期或与数据库不一致（例如执行过数据导入/重置）。请退出后重新登录。"
          : "服务器处理请求时出现问题。您可以重试，或退出后重新登录。"
      }
      hint={
        authError
          ? "若仍无法访问，请点击「退出并重新登录」清除登录状态。"
          : undefined
      }
      showRetry={!authError}
      onRetry={reset}
      showLogout
      showHome={!authError}
    />
  );
}
