from sync import get_client, PURCHASE_APPROVAL_CODE
from lark_oapi.api.approval.v4 import GetApprovalRequest

c = get_client()
req = GetApprovalRequest.builder().approval_code(PURCHASE_APPROVAL_CODE).build()
resp = c.approval.v4.approval.get(req)
if resp.success():
    d = resp.data
    print(f'模板名: {d.approval_name}')
    print(f'状态: {d.status}')
    print(f'Code: {d.approval_code}')
else:
    print(f'FAIL: code={resp.code} msg={resp.msg}')
