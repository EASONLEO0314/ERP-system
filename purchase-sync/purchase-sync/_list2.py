"""Debug: try different listing endpoints"""
import sys, json
sys.path.insert(0, '/Users/eason/code/飞书ERP集成/purchase-sync')
from config import FEISHU_APP_ID, FEISHU_APP_SECRET
import requests

r = requests.post('https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal',
    json={'app_id': FEISHU_APP_ID, 'app_secret': FEISHU_APP_SECRET})
token = r.json().get('tenant_access_token', '')
print(f"Token length: {len(token)}")

# Try using the same token to list purchase instances (this works in sync.py via SDK)
r2 = requests.get('https://open.feishu.cn/open-apis/approval/v4/instances',
    headers={'Authorization': f'Bearer {token}'},
    params={'approval_code': 'BDCD4F8A-A214-455A-A272-712AC8B67FD0', 'page_size': 2})
print("Instance list:", r2.json().get('code'), r2.json().get('msg'))

# Try listing approvals with different params
r3 = requests.get('https://open.feishu.cn/open-apis/approval/v4/approvals',
    headers={'Authorization': f'Bearer {token}'})
print("Approvals (no params):", r3.json().get('code'), r3.json().get('msg'))

# Try with page_token instead
r4 = requests.get('https://open.feishu.cn/open-apis/approval/v4/approvals?page_size=20',
    headers={'Authorization': f'Bearer {token}'})
print("Approvals (query string):", r4.json().get('code'), r4.json().get('msg'))
