"""不指定 approval_code，看飞书有没有任何审批数据"""
from sync import get_client
from lark_oapi.api.approval.v4 import ListInstanceRequest
from datetime import datetime, timezone, timedelta

c = get_client()
now = datetime.now(timezone.utc)
start = now - timedelta(days=30)

# 不传 approval_code
req = ListInstanceRequest.builder() \
    .page_size(10) \
    .start_time(int(start.timestamp() * 1000)) \
    .end_time(int(now.timestamp() * 1000)) \
    .build()

resp = c.approval.v4.instance.list(req)
print(f'success={resp.success()} code={resp.code}')
if resp.data:
    ids = resp.data.instance_code_list or []
    print(f'总计: {len(ids)} 条')
