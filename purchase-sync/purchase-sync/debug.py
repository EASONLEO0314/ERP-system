"""调试：查看飞书 API 原始返回"""
from sync import get_client, PURCHASE_APPROVAL_CODE
from lark_oapi.api.approval.v4 import ListInstanceRequest
from datetime import datetime, timezone, timedelta

client = get_client()
now = datetime.now(timezone.utc)
start = now - timedelta(days=1)

req = ListInstanceRequest.builder() \
    .page_size(50) \
    .approval_code(PURCHASE_APPROVAL_CODE) \
    .start_time(int(start.timestamp() * 1000)) \
    .end_time(int(now.timestamp() * 1000)) \
    .build()

resp = client.approval.v4.instance.list(req)
print(f'success={resp.success()}')
print(f'code={resp.code} msg={resp.msg}')
if resp.data:
    ids = resp.data.instance_code_list or []
    print(f'instance_count={len(ids)}')
    for i in ids:
        print(f'  - {i}')
