"use client";

import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type AppErrorPanelProps = {
  title?: string;
  description?: string;
  hint?: string;
  showRetry?: boolean;
  onRetry?: () => void;
  showLogout?: boolean;
  showHome?: boolean;
};

export function AppErrorPanel({
  title = "页面加载失败",
  description = "服务器处理请求时出现问题。若刚重置过数据库或账号有变更，请先退出再重新登录。",
  hint,
  showRetry = true,
  onRetry,
  showLogout = true,
  showHome = true,
}: AppErrorPanelProps) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4 sm:p-6">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            {title}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">{description}</p>
          {hint ? <p className="text-sm text-amber-700 dark:text-amber-400">{hint}</p> : null}
          <div className="flex flex-wrap gap-2">
            {showLogout ? (
              <LogoutButton variant="default" size="default" label="退出并重新登录" />
            ) : null}
            {showRetry && onRetry ? (
              <Button type="button" variant="outline" onClick={onRetry}>
                <RefreshCw className="mr-2 h-4 w-4" />
                重试
              </Button>
            ) : null}
            {showHome ? (
              <Link href="/">
                <Button type="button" variant="outline">
                  返回首页
                </Button>
              </Link>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
