"""不指定 approval_code"""
from sync import get_client
from lark_oapi.api.approval.v4 import QueryInstanceRequest, InstanceSearch
from datetime import datetime, timezone, timedelta

c = get_client()
now = datetime.now(timezone.utc)
start = now - timedelta(days=30)

body = InstanceSearch.builder() \
    .instance_start_time_from(int(start.timestamp() * 1000)) \
    .instance_start_time_to(int(now.timestamp() * 1000)) \
    .build()

req = QueryInstanceRequest.builder().page_size(10).request_body(body).build()
resp = c.approval.v4.instance.query(req)

print(f'success={resp.success()} code={resp.code} msg={resp.msg}')
if resp.data:
    print(f'count={resp.data.count}')
    for item in (resp.data.instance_list or [])[:5]:
        inst = item.instance
        print(f'  [{inst.status}] {inst.title}  code={inst.code}')
