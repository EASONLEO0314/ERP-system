import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, User, Settings } from "lucide-react";

export default function SickLeaveRulesDocumentation() {
  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-3xl font-bold">病假分段计薪规则配置</h1>
        <p className="text-muted-foreground mt-2">
          详细说明如何配置和使用病假按累计天数分段计薪功能
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              配置说明
            </CardTitle>
            <CardDescription>
              如何设置病假分段计薪规则
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              <li className="flex items-start">
                <Badge variant="secondary" className="mr-2 mt-0.5">1</Badge>
                <span>进入 <strong>系统设置 → 病假规则</strong> 页面</span>
              </li>
              <li className="flex items-start">
                <Badge variant="secondary" className="mr-2 mt-0.5">2</Badge>
                <span>点击 <strong>新建规则</strong> 按钮</span>
              </li>
              <li className="flex items-start">
                <Badge variant="secondary" className="mr-2 mt-0.5">3</Badge>
                <span>选择规则适用范围（全局/用户/项目）</span>
              </li>
              <li className="flex items-start">
                <Badge variant="secondary" className="mr-2 mt-0.5">4</Badge>
                <span>配置病假分段规则，如第1-5天80%，第6-20天60%，第21天以后40%</span>
              </li>
              <li className="flex items-start">
                <Badge variant="secondary" className="mr-2 mt-0.5">5</Badge>
                <span>设置规则生效时间</span>
              </li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              计算逻辑
            </CardTitle>
            <CardDescription>
              病假分段计薪的计算方式
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              <li className="flex items-start">
                <Badge variant="outline" className="mr-2 mt-0.5">示例</Badge>
                <span><strong>第1-5天</strong>：80%薪资</span>
              </li>
              <li className="flex items-start">
                <Badge variant="outline" className="mr-2 mt-0.5">示例</Badge>
                <span><strong>第6-20天</strong>：60%薪资</span>
              </li>
              <li className="flex items-start">
                <Badge variant="outline" className="mr-2 mt-0.5">示例</Badge>
                <span><strong>第21天及以后</strong>：40%薪资</span>
              </li>
              <li className="flex items-start mt-3">
                <Badge variant="default" className="mr-2 mt-0.5">注意</Badge>
                <span>计算基于年度累计病假天数，跨年度重新计算</span>
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            使用场景
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="border rounded-lg p-4">
              <h3 className="font-semibold mb-2">长期病假</h3>
              <p className="text-sm text-muted-foreground">
                员工因疾病需要长期休假时，按照累计天数分段支付薪资，体现人性化关怀同时控制成本
              </p>
            </div>
            <div className="border rounded-lg p-4">
              <h3 className="font-semibold mb-2">差异化管理</h3>
              <p className="text-sm text-muted-foreground">
                不同岗位或级别的员工可设置不同的病假计薪规则，灵活适应公司政策
              </p>
            </div>
            <div className="border rounded-lg p-4">
              <h3 className="font-semibold mb-2">合规性</h3>
              <p className="text-sm text-muted-foreground">
                符合劳动法规要求，合理平衡员工权益与企业成本控制
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            规则配置示例
          </CardTitle>
          <CardDescription>
            实际的病假分段规则配置示例
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2">累计病假天数</th>
                  <th className="text-left py-2">薪资支付比例</th>
                  <th className="text-left py-2">说明</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b">
                  <td className="py-2">第1-5天</td>
                  <td className="py-2">80%</td>
                  <td className="py-2">全额带薪病假</td>
                </tr>
                <tr className="border-b">
                  <td className="py-2">第6-20天</td>
                  <td className="py-2">60%</td>
                  <td className="py-2">部分带薪病假</td>
                </tr>
                <tr>
                  <td className="py-2">第21天及以后</td>
                  <td className="py-2">40%</td>
                  <td className="py-2">最低保障薪资</td>
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>最佳实践建议</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc pl-5 space-y-2">
            <li>定期审查病假规则，确保符合现行法律法规</li>
            <li>与人力资源政策保持一致，确保公平性</li>
            <li>对不同职位级别设定合理的病假计薪规则</li>
            <li>建立病假申请审批流程，确保规则得到正确执行</li>
            <li>保留病假记录，便于薪资计算和合规审计</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}