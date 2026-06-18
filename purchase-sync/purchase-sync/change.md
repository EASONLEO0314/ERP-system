# 审批中心变更记录 — 付款申请 & 用章用印申请

> 日期：2026-06-11 | 进度：5/7 → 7/7

## 新增审批类型

### 付款申请
- **approval_code**：`E6AD3DFD-BD38-401C-8B5B-EE1A8FA2109F`
- **实例数**：26 条
- **字段**：付款事由、付款金额、申请日期、最晚付款日期、收款账户（姓名/账号/开户行）、附件

### 用章用印申请
- **approval_code**：`F38B01C0-47FC-4A72-B682-0DDCCBDC713B`
- **实例数**：3 条
- **字段**：用章事由、用章日期、印章类型、文件名称、文件数量、附件

## 变更文件

### `purchase-sync/sync.py`
- 新增常量 `PAYMENT_CODE`、`SEAL_CODE`
- 新增 `_handle_payment()` → 解析付款字段，summary 格式「事由 | ¥金额」
- 新增 `sync_payment()` → 调度入口
- 新增 `_handle_seal()` → 解析用章字段，summary 格式「事由 | 印章类型」
- 新增 `sync_seal()` → 调度入口
- `sync_all()` 新增 `payment`、`seal` 两种类型

### `purchase-sync/sync.py` — Bug 修复
- `_handle_payment()` 收款账户字段：`widgetAccountName` / `widgetAccountNumber` 可能是字符串而非 dict，增加 `isinstance` 判断兼容两种格式

### `sidereus-ai/app/(dashboard)/approvals/page.tsx`
- `APPROVAL_TYPES` 新增 `payment`、`seal`
- 新增类型定义 `PaymentDetail`、`SealDetail`
- `Approval.detail` union 类型扩展
- 表头动态列新增：付款金额、最晚付款日、印章类型、文件数量
- 行渲染新增 `isPayment`/`isSeal` 分支
- 展开明细新增：收款账户信息（付款）、用章日期/类型/文件名/数量（用章）
- `colSpan` 适配：payment 和 seal 多两列 → colSpan 7，其余 colSpan 6

## 全量数据

| 类型 | 数量 | approval_code |
|------|------|---------------|
| 采购申请 | 6 | BDCD4F8A-... |
| 居家办公 | 18 | 762F77B2-... |
| 请假申请 | 6 | 7D6364D7-... |
| 开票申请 | 4 | 071FA258-... |
| 费用报销 | 50 | 09A69016-... |
| 付款申请 | 26 | E6AD3DFD-... |
| 用章用印 | 3 | F38B01C0-... |
| **合计** | **113** | |
