"use client";

import { useEffect } from "react";
import { AppErrorPanel } from "@/components/auth/app-error-panel";

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[root error]", error.digest ?? error.message);
  }, [error]);

  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-muted/30">
        <AppErrorPanel
          title="系统错误"
          description="应用运行时发生异常。您可以重试，或退出登录后重新进入。"
          onRetry={reset}
          showLogout
          showHome={false}
        />
      </body>
    </html>
  );
}
