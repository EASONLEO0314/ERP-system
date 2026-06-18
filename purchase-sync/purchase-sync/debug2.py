from sync import get_client, PURCHASE_APPROVAL_CODE
from lark_oapi.api.approval.v4 import ListInstanceRequest
from datetime import datetime, timezone, timedelta

c = get_client()
now = datetime.now(timezone.utc)
start = now - timedelta(days=30)
req = ListInstanceRequest.builder().page_size(50).approval_code(PURCHASE_APPROVAL_CODE).start_time(int(start.timestamp()*1000)).end_time(int(now.timestamp()*1000)).build()
resp = c.approval.v4.instance.list(req)
if resp.success():
    ids = resp.data.instance_code_list or []
    print(f'30天范围: {len(ids)} 条')
    for i in ids: print(f'  {i}')
else:
    print(f'FAIL: {resp.code}')
