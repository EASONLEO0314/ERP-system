"use client";

import { useState, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PlusCircle } from "lucide-react";
import { toast } from "sonner";
import { ProjectCategoryBusinessRuleConfig } from "@/components/categories/project-category-business-rule-config";
import { UserCategoryBusinessRuleConfig } from "@/components/categories/user-category-business-rule-config";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

// UserCategory 操作相关函数尚未实现，先模拟数据
// 实际开发中需要实现这些函数

// 模拟用户类别数据结构
type UserCategory = {
  id: string;
  name: string;
  code: string;
  sort: number;
  createdAt: Date;
  updatedAt: Date;
};

type ProjectCategoryMock = {
  id: string;
  name: string;
  templateKey: string;
  createdAt: Date;
  updatedAt: Date;
};

// 用户类别表单验证
const userCategoryFormSchema = z.object({
  name: z.string().min(1, "请输入类别名称").max(100, "类别名称不能超过100个字符"),
  code: z.string().min(1, "请输入类别编码").max(50, "类别编码不能超过50个字符"),
});

type UserCategoryFormValues = z.infer<typeof userCategoryFormSchema>;

export default function CategoryBusinessRuleManagement() {
  const [projectCategories, setProjectCategories] = useState<ProjectCategoryMock[]>([]);
  const [userCategories, setUserCategories] = useState<UserCategory[]>([]);
  const [loading, setLoading] = useState(true);

  // 添加用户类别的对话框控制
  const [userCategoryDialogOpen, setUserCategoryDialogOpen] = useState(false);

  const userCategoryForm = useForm<UserCategoryFormValues>({
    resolver: zodResolver(userCategoryFormSchema),
    defaultValues: {
      name: "",
      code: "",
    },
  });

  // 模拟加载数据
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);

      // 模拟获取项目类别数据
      const projectCategoriesData = [
        { id: "1", name: "研发项目", templateKey: "RND", createdAt: new Date(), updatedAt: new Date() },
        { id: "2", name: "市场项目", templateKey: "MKT", createdAt: new Date(), updatedAt: new Date() },
        { id: "3", name: "运营项目", templateKey: "OPS", createdAt: new Date(), updatedAt: new Date() },
      ];

      // 模拟获取用户类别数据
      const userCategoriesData: UserCategory[] = [
        { id: "1", name: "管理员", code: "ADMIN", sort: 1, createdAt: new Date(), updatedAt: new Date() },
        { id: "2", name: "普通员工", code: "EMPLOYEE", sort: 2, createdAt: new Date(), updatedAt: new Date() },
        { id: "3", name: "销售", code: "SALES", sort: 3, createdAt: new Date(), updatedAt: new Date() },
      ];

      setProjectCategories(projectCategoriesData);
      setUserCategories(userCategoriesData);
    } catch (error) {
      console.error("加载数据失败:", error);
      toast.error("加载数据失败");
    } finally {
      setLoading(false);
    }
  };

  const handleUserCategorySubmit = async (data: UserCategoryFormValues) => {
    try {
      // 模拟创建用户类别
      const newUserCategory: UserCategory = {
        id: `user-cat-${Date.now()}`,
        name: data.name,
        code: data.code,
        sort: userCategories.length,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      setUserCategories([...userCategories, newUserCategory]);
      toast.success("用户类别创建成功");
      setUserCategoryDialogOpen(false);
      userCategoryForm.reset();
    } catch (error) {
      console.error("创建用户类别失败:", error);
      toast.error("创建用户类别失败");
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto py-10">
        <div className="h-8 w-64 bg-gray-200 animate-pulse rounded mb-8"></div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-white rounded-lg shadow p-6 animate-pulse">
              <div className="h-6 bg-gray-200 rounded w-3/4 mb-4"></div>
              <div className="h-4 bg-gray-200 rounded w-full mb-2"></div>
              <div className="h-4 bg-gray-200 rounded w-5/6 mb-4"></div>
              <div className="h-10 bg-gray-200 rounded w-full"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">类别业务规则管理</h1>
        <p className="text-muted-foreground">
          配置项目类别和用户类别的业务规则，控制不同类别的行为和权限
        </p>
      </div>

      <Tabs defaultValue="project" className="space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="project">项目类别</TabsTrigger>
          <TabsTrigger value="user">用户类别</TabsTrigger>
        </TabsList>

        {/* 项目类别业务规则管理 */}
        <TabsContent value="project" className="space-y-6">
          <div className="flex justify-end">
            <Button variant="outline" size="sm" className="h-8 gap-1">
              <PlusCircle className="h-3.5 w-3.5" />
              <span>批量导入</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projectCategories.map((category) => (
              <Card key={category.id}>
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-lg">{category.name}</CardTitle>
                      <CardDescription>{category.templateKey}</CardDescription>
                    </div>
                    <Badge variant="secondary">项目类别</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex justify-between items-center">
                    <div className="text-sm text-muted-foreground">
                      创建于 {new Date(category.createdAt).toLocaleDateString()}
                    </div>
                    <ProjectCategoryBusinessRuleConfig
                      category={category}
                      onRuleSaved={loadData}
                    />
                  </div>
                </CardContent>
              </Card>
            ))}

            {projectCategories.length === 0 && (
              <div className="col-span-full text-center py-12">
                <p className="text-muted-foreground">暂无项目类别</p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* 用户类别业务规则管理 */}
        <TabsContent value="user" className="space-y-6">
          <div className="flex justify-between">
            <div></div>
            <Dialog open={userCategoryDialogOpen} onOpenChange={setUserCategoryDialogOpen}>
              <DialogTrigger render={<Button variant="outline" size="sm" className="h-8 gap-1" />}>
                  <PlusCircle className="h-3.5 w-3.5" />
                  <span>新增用户类别</span>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>新增用户类别</DialogTitle>
                </DialogHeader>
                <Form {...userCategoryForm}>
                  <form onSubmit={userCategoryForm.handleSubmit(handleUserCategorySubmit)} className="space-y-4">
                    <FormField
                      control={userCategoryForm.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>类别名称 *</FormLabel>
                          <FormControl>
                            <Input placeholder="请输入类别名称" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={userCategoryForm.control}
                      name="code"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>类别编码 *</FormLabel>
                          <FormControl>
                            <Input placeholder="请输入类别编码" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="flex justify-end space-x-2 pt-4">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setUserCategoryDialogOpen(false);
                          userCategoryForm.reset();
                        }}
                      >
                        取消
                      </Button>
                      <Button type="submit">
                        保存
                      </Button>
                    </div>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {userCategories.map((category) => (
              <Card key={category.id}>
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-lg">{category.name}</CardTitle>
                      <CardDescription>编码: {category.code}</CardDescription>
                    </div>
                    <Badge variant="secondary">用户类别</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex justify-between items-center">
                    <div className="text-sm text-muted-foreground">
                      创建于 {new Date(category.createdAt).toLocaleDateString()}
                    </div>
                    <UserCategoryBusinessRuleConfig
                      category={category}
                      onRuleSaved={loadData}
                    />
                  </div>
                </CardContent>
              </Card>
            ))}

            {userCategories.length === 0 && (
              <div className="col-span-full text-center py-12">
                <p className="text-muted-foreground">暂无用户类别</p>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      <div className="mt-8 p-4 bg-blue-50 rounded-lg border border-blue-200">
        <h3 className="font-semibold text-blue-800 mb-2">说明</h3>
        <ul className="text-sm text-blue-700 list-disc pl-5 space-y-1">
          <li><strong>项目类别业务规则：</strong>控制项目的工作流、工时要求、审批规则和预算控制</li>
          <li><strong>用户类别业务规则：</strong>控制用户的薪资计算、权限分配和功能访问</li>
          <li>配置完成后，规则将在相关业务流程中自动生效</li>
        </ul>
      </div>
    </div>
  );
}
