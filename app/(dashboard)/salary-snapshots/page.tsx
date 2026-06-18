"use client";

import React, { useState, useEffect, useCallback } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  calculateAndSaveSalarySnapshot,
  getSalarySnapshots,
} from "@/lib/actions/salary-rules";
import { getUsers } from "@/lib/actions/users";

// 定义薪资快照类型
type SalarySnapshot = {
  id: string;
  userId: string;
  period: string;
  totalHours: number;
  annualLeaveHours: number;
  compTimeHours: number;
  personalLeaveHours: number;
  overtimeHours: number;
  salaryDetails: unknown;
  ruleSnapshot: unknown;
  calculatedAt: Date;
  calculatedBy: string;
  confirmedAt: Date | null;
  confirmedBy: string | null;
  userName: string;
};

const getCurrentPeriod = () => format(new Date(), "yyyy-MM");

const SalarySnapshotsPage = () => {
  const [snapshots, setSnapshots] = useState<SalarySnapshot[]>([]);
  const [users, setUsers] = useState<{ id: string; name: string }[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedPeriod, setSelectedPeriod] = useState<string>(getCurrentPeriod);
  const [isLoading, setIsLoading] = useState(true);
  const [availablePeriods, setAvailablePeriods] = useState<string[]>([getCurrentPeriod()]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      // 加载用户列表
      const usersResult = await getUsers();
      if (Array.isArray(usersResult)) {
        setUsers(usersResult.map(u => ({ id: u.id, name: u.name })));
      } else {
        toast.error("获取用户列表失败");
      }

      // 获取所有可用的期间
      const snapshotsResult = await getSalarySnapshots();
      if (snapshotsResult.success && snapshotsResult.data) {
        // 提取所有唯一的期间
        const periods = Array.from(
          new Set([getCurrentPeriod(), ...snapshotsResult.data.map((s) => s.period)]),
        );
        setAvailablePeriods(periods.sort().reverse()); // 按时间倒序排列

        // 设置最新的期间为默认值
        setSelectedPeriod((current) => current || periods[0] || getCurrentPeriod());
      }
    } catch (error) {
      console.error("加载数据时出错：", error);
      toast.error("加载数据失败");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadSnapshots = useCallback(async () => {
    try {
      const result = await getSalarySnapshots(selectedUserId || undefined, selectedPeriod || undefined);
      if (result.success && result.data) {
        setSnapshots(result.data.map(snapshot => ({
          ...snapshot,
          calculatedAt: new Date(snapshot.calculatedAt),
          confirmedAt: snapshot.confirmedAt ? new Date(snapshot.confirmedAt) : null,
        })));
      } else {
        toast.error("获取薪资快照失败：" + result.message);
      }
    } catch (error) {
      console.error("加载快照时出错：", error);
      toast.error("加载快照失败");
    }
  }, [selectedUserId, selectedPeriod]);

  // 加载数据
  useEffect(() => {
    void loadData();
  }, [loadData]);

  // 当用户或期间变化时，重新加载快照
  useEffect(() => {
    void loadSnapshots();
  }, [loadSnapshots]);

  const handleCalculateForUser = async (userId: string) => {
    if (!selectedPeriod) {
      toast.error("请选择一个期间");
      return;
    }

    // 解析期间字符串 "YYYY-MM"
    const [year, month] = selectedPeriod.split('-').map(Number);
    const date = new Date(year, month - 1, 1); // 设置为该月第一天

    try {
      const result = await calculateAndSaveSalarySnapshot(userId, selectedPeriod, date);
      if (result.success) {
        toast.success(result.message);
        void loadSnapshots(); // 重新加载快照
      } else {
        toast.error(result.message);
      }
    } catch (error) {
      console.error("计算薪资快照时出错：", error);
      toast.error("计算薪资快照失败");
    }
  };

  const handleCalculateAll = async () => {
    if (!selectedPeriod) {
      toast.error("请选择一个期间");
      return;
    }

    setIsLoading(true);
    try {
      // 对所有用户计算薪资快照
      for (const user of users) {
        await handleCalculateForUser(user.id);
      }
      toast.success("所有用户的薪资快照已计算完成");
    } catch (error) {
      console.error("批量计算快照时出错：", error);
      toast.error("批量计算快照失败");
    } finally {
      setIsLoading(false);
      void loadSnapshots(); // 重新加载快照
    }
  };

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold">薪资快照管理</h1>
        <p className="text-muted-foreground mt-1">
          管理和查看薪资快照，保留历史薪资规则和计算结果
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>筛选条件</CardTitle>
          <CardDescription>
            选择用户和期间来查看对应的薪资快照
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="user">选择用户</Label>
              <Select
                value={selectedUserId}
                onValueChange={(value) => setSelectedUserId(value ?? "")}
              >
                <SelectTrigger>
                  <SelectValue placeholder="所有用户" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">所有用户</SelectItem>
                  {users.map(user => (
                    <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="period">选择期间</Label>
              <Select
                value={selectedPeriod}
                onValueChange={(value) => setSelectedPeriod(value ?? "")}
              >
                <SelectTrigger>
                  <SelectValue placeholder="选择期间" />
                </SelectTrigger>
                <SelectContent>
                  {availablePeriods.map(period => (
                    <SelectItem key={period} value={period}>{period}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end space-x-2">
              <Button
                onClick={() => void loadSnapshots()}
                disabled={isLoading}
              >
                查询
              </Button>
              <Button
                variant="outline"
                onClick={handleCalculateAll}
                disabled={isLoading}
              >
                计算当期全部
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {snapshots.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>薪资快照列表</CardTitle>
            <CardDescription>
              显示符合条件的薪资快照记录
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>用户</TableHead>
                    <TableHead>期间</TableHead>
                    <TableHead>总工时</TableHead>
                    <TableHead>年假时长</TableHead>
                    <TableHead>调休假时长</TableHead>
                    <TableHead>事假时长</TableHead>
                    <TableHead>加班时长</TableHead>
                    <TableHead>计算时间</TableHead>
                    <TableHead>操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {snapshots.map((snapshot) => (
                    <TableRow key={snapshot.id}>
                      <TableCell className="font-medium">{snapshot.userName}</TableCell>
                      <TableCell>{snapshot.period}</TableCell>
                      <TableCell>{snapshot.totalHours.toFixed(1)}h</TableCell>
                      <TableCell>{snapshot.annualLeaveHours.toFixed(1)}h</TableCell>
                      <TableCell>{snapshot.compTimeHours.toFixed(1)}h</TableCell>
                      <TableCell>{snapshot.personalLeaveHours.toFixed(1)}h</TableCell>
                      <TableCell>{snapshot.overtimeHours.toFixed(1)}h</TableCell>
                      <TableCell>{format(snapshot.calculatedAt, "yyyy-MM-dd HH:mm")}</TableCell>
                      <TableCell>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleCalculateForUser(snapshot.userId)}
                        >
                          重新计算
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            加载中...
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            暂无薪资快照，请选择用户和期间后点击查询，或使用&quot;计算当期全部&quot;生成快照
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>薪资快照说明</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc pl-5 space-y-2 text-sm text-muted-foreground">
            <li>薪资快照保存了特定时间点的薪资计算结果和所使用的规则</li>
            <li>即使后续修改了薪资规则，历史快照仍然保留当时的规则配置</li>
            <li>可用于薪资审计、历史查询和合规检查</li>
            <li>每个快照包含了薪资构成详情和规则快照，确保计算过程可追溯</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
};

export default SalarySnapshotsPage;
