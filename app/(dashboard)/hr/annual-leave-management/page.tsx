"use client";

import React, { useState, useEffect } from "react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { CalendarIcon } from "lucide-react";
import { LeaveType } from "@prisma/client";
import { cn } from "@/lib/utils";
import { getUsers } from "@/lib/actions/users";
import {
  adjustTrackedLeaveBalance,
  updateAnnualLeaveForUser,
} from "@/lib/actions/annual-leave-rules";
import { AnnualLeaveCalculator } from "@/lib/annual-leave-calculator";

// 定义用户类型（扩展自现有用户类型）
type ExtendedUser = {
  id: string;
  name: string;
  username: string;
  departmentName: string | null;
  joinedCompanyAt: Date | null;
  previousWorkYears: number;
  currentTotalWorkYears: number | null;
  annualLeaveQuota: number | null;
  annualLeaveBalance: number;
  compTimeBalance: number;
};

const AnnualLeaveManagePage = () => {
  const [users, setUsers] = useState<ExtendedUser[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedUser, setSelectedUser] = useState<ExtendedUser | null>(null);
  const [updatedUser, setUpdatedUser] = useState<Partial<ExtendedUser>>({});
  const [annualLeaveBalanceInput, setAnnualLeaveBalanceInput] = useState("0");
  const [compTimeBalanceInput, setCompTimeBalanceInput] = useState("0");

  // 加载用户数据
  useEffect(() => {
    const loadData = async () => {
      try {
        // 获取用户列表
        const usersResult = await getUsers();
        if (Array.isArray(usersResult)) {
          // 转换用户数据，添加年假相关字段
          const extendedUsers = usersResult.map(user => ({
            id: user.id,
            name: user.name,
            username: user.username,
            departmentName: user.departmentName,
            joinedCompanyAt: user.joinedCompanyAt || null,
            previousWorkYears: user.previousWorkYears || 0,
            currentTotalWorkYears: user.currentTotalWorkYears || 0,
            annualLeaveQuota: user.annualLeaveQuota || 0,
            annualLeaveBalance: user.annualLeaveBalance || 0,
            compTimeBalance: user.compTimeBalance || 0,
          }));

          setUsers(extendedUsers);
        } else {
          toast.error("获取用户列表失败");
        }
      } catch (error) {
        console.error("加载数据时出错：", error);
        toast.error("加载数据失败");
      }
    };

    loadData();
  }, []);

  // 当选择用户时，加载该用户的详细信息
  useEffect(() => {
    if (selectedUserId) {
      const user = users.find(u => u.id === selectedUserId);
      if (user) {
        setSelectedUser(user);
        setUpdatedUser({
          id: user.id,
          joinedCompanyAt: user.joinedCompanyAt,
          previousWorkYears: user.previousWorkYears,
        });
        setAnnualLeaveBalanceInput(String(user.annualLeaveBalance || 0));
        setCompTimeBalanceInput(String(user.compTimeBalance || 0));
      }
    } else {
      setSelectedUser(null);
      setUpdatedUser({});
    }
  }, [selectedUserId, users]);

  const handleSaveUserAnnualLeave = async () => {
    if (!selectedUser) {
      toast.error("请选择用户");
      return;
    }

    try {
      // 更新用户信息
      const result = await updateAnnualLeaveForUser(selectedUser.id);

      if (result.success) {
        toast.success(result.message);

        // 重新加载数据
        const usersResult = await getUsers();
        if (Array.isArray(usersResult)) {
          const extendedUsers = usersResult.map(user => ({
            id: user.id,
            name: user.name,
            username: user.username,
            departmentName: user.departmentName,
            joinedCompanyAt: user.joinedCompanyAt || null,
            previousWorkYears: user.previousWorkYears || 0,
            currentTotalWorkYears: user.currentTotalWorkYears || 0,
            annualLeaveQuota: user.annualLeaveQuota || 0,
            annualLeaveBalance: user.annualLeaveBalance || 0,
            compTimeBalance: user.compTimeBalance || 0,
          }));

          setUsers(extendedUsers);

          // 重新选择用户以刷新显示
          const refreshedUser = extendedUsers.find(u => u.id === selectedUser.id);
          if (refreshedUser) {
            setSelectedUser(refreshedUser);
            setUpdatedUser({
              id: refreshedUser.id,
              joinedCompanyAt: refreshedUser.joinedCompanyAt,
              previousWorkYears: refreshedUser.previousWorkYears,
            });
          }
        }
      } else {
        toast.error(result.message);
      }
    } catch (error) {
      console.error("更新年假信息时出错：", error);
      toast.error("更新年假信息失败");
    }
  };

  const handleManualCalculation = () => {
    if (!selectedUser) {
      toast.error("请选择用户");
      return;
    }

    // 使用计算器计算总工作年限
    const totalWorkYears = AnnualLeaveCalculator.calculateTotalWorkYears(
      updatedUser.previousWorkYears || 0,
      updatedUser.joinedCompanyAt as Date || selectedUser.joinedCompanyAt,
      new Date()
    );

    // 根据默认规则计算年假天数
    const annualLeaveDays = AnnualLeaveCalculator.getAnnualLeaveDaysForYears(
      totalWorkYears,
      [] // 使用默认规则
    );

    // 创建新的用户对象
    const updatedSelectedUser: ExtendedUser = {
      ...selectedUser,
      previousWorkYears: updatedUser.previousWorkYears || 0,
      joinedCompanyAt: updatedUser.joinedCompanyAt as Date || selectedUser.joinedCompanyAt,
      currentTotalWorkYears: totalWorkYears,
      annualLeaveQuota: annualLeaveDays,
      annualLeaveBalance: annualLeaveDays * 8, // 假设每天8小时
      compTimeBalance: selectedUser.compTimeBalance,
    };

    setSelectedUser(updatedSelectedUser);
    toast.success(`手动计算完成 - 总工作年限: ${totalWorkYears}, 年假额度: ${annualLeaveDays}天`);
  };

  const reloadUsers = async (targetUserId: string) => {
    const usersResult = await getUsers();
    if (!Array.isArray(usersResult)) {
      return;
    }

    const extendedUsers = usersResult.map(user => ({
      id: user.id,
      name: user.name,
      username: user.username,
      departmentName: user.departmentName,
      joinedCompanyAt: user.joinedCompanyAt || null,
      previousWorkYears: user.previousWorkYears || 0,
      currentTotalWorkYears: user.currentTotalWorkYears || 0,
      annualLeaveQuota: user.annualLeaveQuota || 0,
      annualLeaveBalance: user.annualLeaveBalance || 0,
      compTimeBalance: user.compTimeBalance || 0,
    }));

    setUsers(extendedUsers);
    const refreshedUser = extendedUsers.find(user => user.id === targetUserId);
    if (refreshedUser) {
      setSelectedUser(refreshedUser);
      setAnnualLeaveBalanceInput(String(refreshedUser.annualLeaveBalance || 0));
      setCompTimeBalanceInput(String(refreshedUser.compTimeBalance || 0));
    }
  };

  const handleAdjustBalance = async (leaveType: LeaveType, targetBalanceHours: number) => {
    if (!selectedUser) {
      toast.error("璇烽€夋嫨鐢ㄦ埛");
      return;
    }

    const result = await adjustTrackedLeaveBalance({
      userId: selectedUser.id,
      leaveType,
      targetBalanceHours,
      note: "HR manual balance adjustment",
    });

    if (result.success) {
      toast.success(result.message);
      await reloadUsers(selectedUser.id);
    } else {
      toast.error(result.message);
    }
  };

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold">年假管理</h1>
        <p className="text-muted-foreground mt-1">
          管理员工的年假信息，包括入职日期、累计工作年限和年假额度
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 用户选择面板 */}
        <Card>
          <CardHeader>
            <CardTitle>选择用户</CardTitle>
            <CardDescription>
              从列表中选择要管理年假信息的员工
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="user">选择员工</Label>
                <Select value={selectedUserId} onValueChange={(value) => value && setSelectedUserId(value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="请选择员工" />
                  </SelectTrigger>
                  <SelectContent>
                    {users.map(user => (
                      <SelectItem key={user.id} value={user.id}>
                        {user.name} ({user.departmentName || '无部门'})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedUser && (
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">姓名</span>
                    <span>{selectedUser.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">部门</span>
                    <span>{selectedUser.departmentName || '-'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">当前总工作年限</span>
                    <span>{selectedUser.currentTotalWorkYears || 0} 年</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">年假额度</span>
                    <span>{selectedUser.annualLeaveQuota || 0} 天</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">年假余额</span>
                    <span>{selectedUser.annualLeaveBalance || 0} 小时</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">调休余额</span>
                    <span>{selectedUser.compTimeBalance || 0} 小时</span>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* 用户信息编辑面板 */}
        {selectedUser && (
          <Card>
            <CardHeader>
              <CardTitle>编辑年假信息</CardTitle>
              <CardDescription>
                修改员工的入职信息以计算年假额度
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="joinedCompanyAt">加入公司日期</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant={"outline"}
                        className={cn(
                          "w-full justify-start text-left font-normal",
                          !(updatedUser.joinedCompanyAt || selectedUser.joinedCompanyAt) && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {(updatedUser.joinedCompanyAt || selectedUser.joinedCompanyAt)
                          ? format(new Date(updatedUser.joinedCompanyAt || selectedUser.joinedCompanyAt!), "yyyy-MM-dd")
                          : <span>选择日期</span>}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={updatedUser.joinedCompanyAt ?
                          typeof updatedUser.joinedCompanyAt === 'string' ? new Date(updatedUser.joinedCompanyAt) : updatedUser.joinedCompanyAt
                          : selectedUser.joinedCompanyAt ? selectedUser.joinedCompanyAt instanceof Date ? selectedUser.joinedCompanyAt : new Date(selectedUser.joinedCompanyAt) : undefined}
                        onSelect={(date) => setUpdatedUser(prev => ({
                          ...prev,
                          joinedCompanyAt: date
                        }))}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="previousWorkYears">加入公司前累计工作年限</Label>
                  <Input
                    id="previousWorkYears"
                    type="number"
                    min="0"
                    step="0.1"
                    value={updatedUser.previousWorkYears || selectedUser.previousWorkYears}
                    onChange={(e) => setUpdatedUser(prev => ({
                      ...prev,
                      previousWorkYears: parseFloat(e.target.value) || 0
                    }))}
                  />
                </div>

                <div className="pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleManualCalculation}
                    className="mr-2"
                  >
                    手动计算
                  </Button>
                  <Button onClick={handleSaveUserAnnualLeave}>
                    保存并更新年假
                  </Button>
                </div>

                <div className="grid grid-cols-1 gap-4 border-t pt-4">
                  <div className="space-y-2">
                    <Label htmlFor="annualLeaveBalanceInput">年假目标余额（小时）</Label>
                    <div className="flex gap-2">
                      <Input
                        id="annualLeaveBalanceInput"
                        type="number"
                        min="0"
                        step="0.5"
                        value={annualLeaveBalanceInput}
                        onChange={(event) => setAnnualLeaveBalanceInput(event.target.value)}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                          handleAdjustBalance(
                            LeaveType.ANNUAL_LEAVE,
                            parseFloat(annualLeaveBalanceInput) || 0,
                          )
                        }
                      >
                        调整
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="compTimeBalanceInput">调休目标余额（小时）</Label>
                    <div className="flex gap-2">
                      <Input
                        id="compTimeBalanceInput"
                        type="number"
                        min="0"
                        step="0.5"
                        value={compTimeBalanceInput}
                        onChange={(event) => setCompTimeBalanceInput(event.target.value)}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                          handleAdjustBalance(
                            LeaveType.COMPENSATORY_TIME,
                            parseFloat(compTimeBalanceInput) || 0,
                          )
                        }
                      >
                        调整
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 计算结果面板 */}
        {selectedUser && (
          <Card>
            <CardHeader>
              <CardTitle>年假计算结果</CardTitle>
              <CardDescription>
                根据更新的信息计算的年假额度
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="space-y-2">
                  <h4 className="font-medium">当前信息</h4>
                  <div className="text-sm space-y-1">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">入职日期:</span>
                      <span>{(updatedUser.joinedCompanyAt || selectedUser.joinedCompanyAt) ? format(new Date(updatedUser.joinedCompanyAt || selectedUser.joinedCompanyAt!), "yyyy-MM-dd") : "未设置"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">之前工作年限:</span>
                      <span>{updatedUser.previousWorkYears || selectedUser.previousWorkYears} 年</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="font-medium">计算结果</h4>
                  <div className="text-sm space-y-1">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">总工作年限:</span>
                      <span>{selectedUser.currentTotalWorkYears} 年</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">年假额度:</span>
                      <span>{selectedUser.annualLeaveQuota} 天</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">年假余额:</span>
                      <span>{selectedUser.annualLeaveBalance} 小时</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <h4 className="font-medium mb-2">计算规则</h4>
                  <ul className="text-xs text-muted-foreground space-y-1">
                    <li>• 满1年不满10年：5天年假</li>
                    <li>• 满10年不满20年：10天年假</li>
                    <li>• 满20年：15天年假</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default AnnualLeaveManagePage;
