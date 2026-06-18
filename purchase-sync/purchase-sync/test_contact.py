"""测试不同 user_id_type"""
from sync import get_client
from lark_oapi.api.contact.v3 import GetUserRequest

client = get_client()
uid = "883bcccc"

for id_type in ["user_id", "open_id"]:
    req = GetUserRequest.builder().user_id(uid).user_id_type(id_type).build()
    resp = client.contact.v3.user.get(req)
    if resp.success() and resp.data:
        print(f'{id_type} ✅ name={resp.data.name}')
    else:
        print(f'{id_type} ❌ code={resp.code} msg={resp.msg}')
