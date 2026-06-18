"""按实例编号搜"""
from sync import get_client, PURCHASE_APPROVAL_CODE
from lark_oapi.api.approval.v4 import QueryInstanceRequest, InstanceSearch, GetInstanceRequest

c = get_client()

# 试试直接按 instance_code 拉
req = GetInstanceRequest.builder().instance_id("202606100005").build()
resp = c.approval.v4.instance.get(req)
if resp.success():
    inst = resp.data
    print(f'✅ 找到了！')
    print(f'  标题: {inst.instance_code}')
    print(f'  状态: {inst.status}')
    print(f'  申请人: {inst.user_name}')
    print(f'  表单字段数: {len(inst.form) if inst.form else 0}')
else:
    print(f'get失败: code={resp.code} msg={resp.msg}')
    # 换 query 搜
    body = InstanceSearch.builder() \
        .approval_code(PURCHASE_APPROVAL_CODE) \
        .instance_code("202606100005") \
        .build()
    req2 = QueryInstanceRequest.builder().request_body(body).build()
    resp2 = c.approval.v4.instance.query(req2)
    print(f'query: success={resp2.success()} code={resp2.code} count={resp2.data.count if resp2.data else 0}')
