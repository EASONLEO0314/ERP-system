"""query 接口"""
from sync import get_client, PURCHASE_APPROVAL_CODE
from lark_oapi.api.approval.v4 import QueryInstanceRequest, InstanceSearch
from datetime import datetime, timezone, timedelta

c = get_client()
now = datetime.now(timezone.utc)
start = now - timedelta(days=7)

body = InstanceSearch.builder() \
    .approval_code(PURCHASE_APPROVAL_CODE) \
    .instance_start_time_from(int(start.timestamp() * 1000)) \
    .instance_start_time_to(int(now.timestamp() * 1000)) \
    .build()

req = QueryInstanceRequest.builder().page_size(10).request_body(body).build()
resp = c.approval.v4.instance.query(req)

print(f'count={resp.data.count}')
items = resp.data.instance_list or []
for item in items:
    inst = item.instance
    print(f'  [{inst.status}] {inst.title}  code={inst.code}  user={inst.user_id}')
if not items:
    print('  无结果')
