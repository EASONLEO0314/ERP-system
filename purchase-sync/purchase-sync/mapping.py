"""
字段映射：飞书采购审批表单字段 → 数据库字段
key 是飞书表单里的字段名（name），value 是数据库列名
"""
MAPPING = {
    "采购物品": "purchase_item",
    "数量": "quantity",
    "单价": "unit_price",
    "总金额": "total_amount",
    "供应商": "supplier",
    "采购事由": "purchase_reason",
    "申请部门": "department",
}
