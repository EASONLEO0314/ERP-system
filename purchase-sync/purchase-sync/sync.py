import json
import sys
import codecs
from datetime import datetime, timezone, timedelta
import lark_oapi as lark
from lark_oapi.api.approval.v4 import ListInstanceRequest, GetInstanceRequest
from lark_oapi.api.contact.v3 import GetUserRequest

# 确保stdout使用UTF-8编码
if sys.stdout.encoding != 'utf-8':
    sys.stdout = codecs.getwriter('utf-8')(sys.stdout.buffer, 'strict')

from config import (
    FEISHU_APP_ID,
    FEISHU_APP_SECRET,
    PURCHASE_APPROVAL_CODE,
    OVERTIME_APPROVAL_CODE,
    has_feishu_credentials,
)
from mapping import MAPPING
from database import init_db, upsert_approval

HOME_OFFICE_CODE = "762F77B2-E5D0-4621-81CB-425C63B32F8D"
LEAVE_CODE = "7D6364D7-0324-4CDE-98CF-B7017B89E8D5"
INVOICE_CODE = "071FA258-87F3-4541-9022-02CCF22915EA"
EXPENSE_CODE = "09A69016-1073-407F-A921-DACA6FED9A76"
PAYMENT_CODE = "E6AD3DFD-BD38-401C-8B5B-EE1A8FA2109F"
SEAL_CODE = "F38B01C0-47FC-4A72-B682-0DDCCBDC713B"


def get_client():
    return (
        lark.Client.builder()
        .app_id(FEISHU_APP_ID)
        .app_secret(FEISHU_APP_SECRET)
        .build()
    )


def get_user_name(client, user_id):
    """调通讯录 API 获取用户姓名，失败回落 user_id"""
    if not user_id:
        return user_id
    uid_types = ["open_id", "user_id"] if user_id.startswith("ou_") else ["user_id"]
    for uid_type in uid_types:
        try:
            req = GetUserRequest.builder().user_id(user_id).user_id_type(uid_type).build()
            resp = client.contact.v3.user.get(req)
            if resp.success() and resp.data and resp.data.user:
                user = resp.data.user
                name = user.name or user.en_name or user.nickname or user.email
                if name:
                    return name
                else:
                    return f"用户({user_id})"
        except Exception:
            pass
    return f"用户({user_id})"


# ─── 采购审批 ────────────────────────────────────────────

def apply_mapping(form_str):
    """解析采购表单字段"""
    result = {"expense_items": []}
    if not form_str:
        return result
    try:
        fields = json.loads(form_str)
    except (json.JSONDecodeError, TypeError):
        return result
    if not isinstance(fields, list):
        return result

    for field in fields:
        if not isinstance(field, dict):
            continue
        name = field.get("name", "")
        ftype = field.get("type", "")

        if ftype == "fieldList":
            rows = field.get("value", [])
            if isinstance(rows, list):
                for row in rows:
                    if not isinstance(row, list):
                        continue
                    item = {}
                    for cell in row:
                        if not isinstance(cell, dict):
                            continue
                        cn = cell.get("name", "")
                        cv = cell.get("value", "")
                        if cn == "名称":
                            item["item_name"] = cv
                        elif cn == "规格":
                            item["spec"] = cv
                        elif cn == "数量":
                            try: item["quantity"] = int(cv)
                            except: item["quantity"] = cv
                        elif cn == "金额":
                            try: item["amount"] = float(cv)
                            except: item["amount"] = cv
                    if item:
                        result["expense_items"].append(item)

        elif name in MAPPING:
            col = MAPPING[name]
            value = field.get("value", "")
            if name == "数量":
                try: result[col] = int(value)
                except: result[col] = None
            elif name in ("单价", "总金额"):
                try: result[col] = float(value)
                except: result[col] = None
            else:
                result[col] = str(value) if value else None

    return result


def sync_purchase():
    return _sync_type("purchase", PURCHASE_APPROVAL_CODE, _handle_purchase)


def _handle_purchase(client, inst):
    mapped = apply_mapping(inst.form)
    detail = {
        "expense_items": mapped.get("expense_items", []),
        "purchase_item": mapped.get("purchase_item"),
        "quantity": mapped.get("quantity"),
        "unit_price": mapped.get("unit_price"),
        "total_amount": mapped.get("total_amount"),
        "supplier": mapped.get("supplier"),
        "purchase_reason": mapped.get("purchase_reason"),
        "department": mapped.get("department"),
    }
    items = detail["expense_items"]
    summary = ", ".join(
        f"{i.get('item_name','')} x{i.get('quantity','?')} ¥{i.get('amount','?')}"
        for i in items
    )
    return detail, summary


# ─── 居家办公 ────────────────────────────────────────────

def sync_home_office():
    return _sync_type("home_office", HOME_OFFICE_CODE, _handle_home_office)


# ─── 请假申请 ────────────────────────────────────────────

def sync_leave():
    return _sync_type("leave", LEAVE_CODE, _handle_leave)


def _handle_leave(client, inst):
    detail = {"leave_type": None, "date_start": None, "date_end": None,
              "date_interval": None, "unit": None, "reason": None}
    if inst.form:
        try:
            fields = json.loads(inst.form) if isinstance(inst.form, str) else inst.form
        except (json.JSONDecodeError, TypeError):
            fields = []
        for field in fields:
            if not isinstance(field, dict):
                continue
            if field.get("type") == "leaveGroupV2" and isinstance(field.get("value"), dict):
                v = field["value"]
                detail["leave_type"] = v.get("name")
                detail["date_start"] = v.get("start")
                detail["date_end"] = v.get("end")
                detail["date_interval"] = v.get("interval")
                detail["unit"] = v.get("unit")
                detail["reason"] = v.get("reason")
    summary_parts = [detail.get("leave_type") or "请假"]
    if detail.get("date_start"):
        summary_parts.append(detail["date_start"][:10])
    summary_parts.append(f"{detail.get('date_interval','?')}{detail.get('unit','')}")
    return detail, " | ".join(summary_parts)


# ─── 开票申请 ────────────────────────────────────────────

def sync_invoice():
    return _sync_type("invoice", INVOICE_CODE, _handle_invoice)


def _handle_invoice(client, inst):
    detail = {"project_name": None, "invoice_type": None,
              "customer_type": None, "payment_date": None,
              "items": [], "attachments": []}
    if inst.form:
        try:
            fields = json.loads(inst.form) if isinstance(inst.form, str) else inst.form
        except (json.JSONDecodeError, TypeError):
            fields = []
        for field in fields:
            if not isinstance(field, dict):
                continue
            name = field.get("name", "")
            value = field.get("value", "")
            ftype = field.get("type", "")
            if name == "项目名称":
                detail["project_name"] = value
            elif name == "发票类型":
                detail["invoice_type"] = value
            elif name == "客户类型":
                detail["customer_type"] = value
            elif name == "付款日期":
                detail["payment_date"] = value
            elif name == "申请明细" and ftype == "fieldList":
                rows = value if isinstance(value, list) else []
                for row in rows:
                    if not isinstance(row, list):
                        continue
                    item = {}
                    for cell in row:
                        if not isinstance(cell, dict):
                            continue
                        cn = cell.get("name", "")
                        cv = cell.get("value", "")
                        if cn == "对方公司完整名称":
                            item["company_name"] = cv
                        elif cn == "对方税号":
                            item["tax_id"] = cv
                        elif cn == "开票金额":
                            item["amount"] = cv
                    if item:
                        detail["items"].append(item)
            elif name and "附件" in name:
                detail["attachments"] = value if isinstance(value, list) else [value] if value else []

    total_amount = sum(i.get("amount", 0) or 0 for i in detail["items"])
    summary = detail.get("project_name") or "开票"
    if total_amount:
        summary += " | ¥{:.2f}".format(total_amount)
    return detail, summary


def _handle_home_office(client, inst):
    detail = {"reason": None, "date_start": None, "date_end": None,
              "date_interval": None, "contact_names": [], "phone": None}
    if inst.form:
        try:
            fields = json.loads(inst.form) if isinstance(inst.form, str) else inst.form
        except (json.JSONDecodeError, TypeError):
            fields = []
        for field in fields:
            if not isinstance(field, dict):
                continue
            name = field.get("name", "")
            value = field.get("value", "")
            if name == "申请原因":
                detail["reason"] = str(value) if value else None
            elif name == "DateInterval" and isinstance(value, dict):
                detail["date_start"] = value.get("start")
                detail["date_end"] = value.get("end")
                detail["date_interval"] = value.get("interval")
            elif name == "联系人" and isinstance(value, list):
                names = []
                for uid in value:
                    n = get_user_name(client, uid)
                    names.append(n)
                detail["contact_names"] = names
            elif name == "联系方式" and isinstance(value, dict):
                cc = value.get("country_code", "")
                nn = value.get("national_number", "")
                detail["phone"] = f"{cc} {nn}" if cc else nn

    summary = detail.get("reason") or "(无)"
    if detail.get("date_start"):
        summary += f" | {detail['date_start'][:10]}"
    return detail, summary


# ─── 费用报销 ────────────────────────────────────────────

def sync_expense():
    return _sync_type("expense", EXPENSE_CODE, _handle_expense)


def _handle_expense(client, inst):
    detail = {"expense_type": None, "reason": None,
              "total_amount": None, "department": None,
              "items": [], "attachments": []}
    if inst.form:
        try:
            fields = json.loads(inst.form) if isinstance(inst.form, str) else inst.form
        except (json.JSONDecodeError, TypeError):
            fields = []
        for field in fields:
            if not isinstance(field, dict):
                continue
            name = field.get("name", "")
            value = field.get("value", "")
            ftype = field.get("type", "")
            if name == "报销类型":
                detail["expense_type"] = value
            elif name == "报销事由":
                detail["reason"] = value
            elif name == "费用汇总":
                detail["total_amount"] = value
            elif name == "部门" and isinstance(value, list) and value:
                detail["department"] = value[0].get("name", "") if isinstance(value[0], dict) else ""
            elif name == "费用明细" and ftype == "fieldList":
                rows = value if isinstance(value, list) else []
                for row in rows:
                    if not isinstance(row, list):
                        continue
                    item = {}
                    for cell in row:
                        if not isinstance(cell, dict):
                            continue
                        cn = cell.get("name", "")
                        cv = cell.get("value", "")
                        if cn == "内容":
                            item["item_name"] = cv
                        elif cn and "日期" in cn:
                            item["date"] = cv
                        elif cn == "金额":
                            item["amount"] = cv
                    if item:
                        detail["items"].append(item)
            elif name and "附件" in name:
                detail["attachments"] = value if isinstance(value, list) else [value] if value else []

    total = detail.get("total_amount") or sum(i.get("amount", 0) or 0 for i in detail["items"])
    summary = detail.get("reason") or detail.get("expense_type") or "报销"
    if total:
        summary += " | ¥{:.2f}".format(float(total))
    return detail, summary


# ─── 付款申请 ────────────────────────────────────────────

def sync_payment():
    return _sync_type("payment", PAYMENT_CODE, _handle_payment)


def _handle_payment(client, inst):
    detail = {"reason": None, "amount": None,
              "apply_date": None, "due_date": None,
              "account_name": None, "account_no": None,
              "bank_name": None, "attachments": []}
    if inst.form:
        try:
            fields = json.loads(inst.form) if isinstance(inst.form, str) else inst.form
        except (json.JSONDecodeError, TypeError):
            fields = []
        for field in fields:
            if not isinstance(field, dict):
                continue
            name = field.get("name", "")
            value = field.get("value", "")
            ftype = field.get("type", "")
            if name == "付款事由":
                detail["reason"] = value
            elif name == "付款金额":
                detail["amount"] = value
            elif name == "申请日期":
                detail["apply_date"] = value
            elif name == "最晚付款日期":
                detail["due_date"] = value
            elif name == "收款账户" and isinstance(value, dict):
                acct_name = value.get("widgetAccountName", "")
                if isinstance(acct_name, dict):
                    detail["account_name"] = acct_name.get("value", "")
                else:
                    detail["account_name"] = str(acct_name) if acct_name else ""
                acct_no = value.get("widgetAccountNumber", "")
                if isinstance(acct_no, dict):
                    detail["account_no"] = acct_no.get("value", "")
                else:
                    detail["account_no"] = str(acct_no) if acct_no else ""
                bank_info = value.get("widgetAccountBankArea", {})
                if isinstance(bank_info, dict):
                    raw_text = bank_info.get("text", "")
                    if raw_text:
                        try:
                            locations = json.loads(raw_text)
                            if isinstance(locations, list):
                                names = [loc.get("name", "") for loc in locations if isinstance(loc, dict)]
                                detail["bank_name"] = " ".join(n for n in names if n)
                            else:
                                detail["bank_name"] = raw_text
                        except (json.JSONDecodeError, TypeError):
                            detail["bank_name"] = raw_text
            elif name and "附件" in name:
                detail["attachments"] = value if isinstance(value, list) else [value] if value else []

    summary = detail.get("reason") or "付款"
    if detail.get("amount"):
        summary += " | ¥{:.2f}".format(float(detail["amount"]))
    return detail, summary


# ─── 用章用印申请 ────────────────────────────────────────

def sync_seal():
    return _sync_type("seal", SEAL_CODE, _handle_seal)


def _handle_seal(client, inst):
    detail = {"reason": None, "seal_date": None, "seal_type": None,
              "file_name": None, "file_count": None, "attachments": []}
    if inst.form:
        try:
            fields = json.loads(inst.form) if isinstance(inst.form, str) else inst.form
        except (json.JSONDecodeError, TypeError):
            fields = []
        for field in fields:
            if not isinstance(field, dict):
                continue
            name = field.get("name", "")
            value = field.get("value", "")
            if name == "用章事由":
                detail["reason"] = value
            elif name == "用章日期":
                detail["seal_date"] = value
            elif name == "印章类型":
                detail["seal_type"] = value
            elif name == "文件名称":
                detail["file_name"] = value
            elif name == "文件数量":
                detail["file_count"] = value
            elif name and "附件" in name:
                detail["attachments"] = value if isinstance(value, list) else [value] if value else []

    summary = detail.get("reason") or "用章"
    if detail.get("seal_type"):
        summary += f" | {detail['seal_type']}"
    return detail, summary


# ─── 通用同步引擎 ────────────────────────────────────────

def sync_overtime():
    if not OVERTIME_APPROVAL_CODE:
        print("[SYNC overtime] OVERTIME_APPROVAL_CODE not configured")
        return 0
    return _sync_type("overtime", OVERTIME_APPROVAL_CODE, _handle_overtime)


def _to_float(value):
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _handle_overtime(client, inst):
    detail = {
        "date_start": None,
        "date_end": None,
        "hours": None,
        "unit": "小时",
        "reason": None,
        "convert_to_comp_time": True,
    }
    if inst.form:
        try:
            fields = json.loads(inst.form) if isinstance(inst.form, str) else inst.form
        except (json.JSONDecodeError, TypeError):
            fields = []
        for field in fields:
            if not isinstance(field, dict):
                continue
            name = str(field.get("name", ""))
            value = field.get("value", "")
            ftype = str(field.get("type", ""))

            if isinstance(value, dict):
                if not detail["date_start"] and value.get("start"):
                    detail["date_start"] = value.get("start")
                if not detail["date_end"] and value.get("end"):
                    detail["date_end"] = value.get("end")
                if detail["hours"] is None:
                    detail["hours"] = _to_float(value.get("interval"))
                if value.get("unit"):
                    detail["unit"] = value.get("unit")
                continue

            if "DateInterval" in name or "dateInterval" in ftype:
                continue
            if "开始" in name or "start" in name.lower():
                detail["date_start"] = value
            elif "结束" in name or "end" in name.lower():
                detail["date_end"] = value
            elif "时长" in name or "小时" in name or "hours" in name.lower() or "interval" in name.lower():
                parsed = _to_float(value)
                if parsed is not None:
                    detail["hours"] = parsed
            elif "原因" in name or "事由" in name or "reason" in name.lower():
                detail["reason"] = str(value) if value else None
            elif "调休" in name or "comp" in name.lower():
                text = str(value).lower()
                detail["convert_to_comp_time"] = text not in ("false", "否", "不转", "0")

    summary = detail.get("reason") or "加班审批"
    if detail.get("hours") is not None:
        summary += f" | {detail['hours']}{detail.get('unit') or '小时'}"
    return detail, summary


def _sync_type(approval_type, approval_code, handler):
    if not has_feishu_credentials():
        print("[SYNC] FEISHU_APP_ID or FEISHU_APP_SECRET not configured")
        return 0

    if not approval_code:
        print(f"[SYNC {approval_type}] approval_code not configured")
        return 0

    init_db()
    client = get_client()
    now = datetime.now(timezone.utc)
    start = now - timedelta(days=30)

    all_ids = []
    page_token = None
    has_more = True
    max_pages = 200  # safety limit
    page_num = 0
    while has_more and page_num < max_pages:
        builder = ListInstanceRequest.builder() \
            .page_size(100) \
            .approval_code(approval_code) \
            .start_time(int(start.timestamp() * 1000)) \
            .end_time(int(now.timestamp() * 1000))
        if page_token:
            builder = builder.page_token(page_token)
        request = builder.build()

        response = client.approval.v4.instance.list(request)
        if not response.success():
            print(f"[SYNC {approval_type}] list error code={response.code} msg={response.msg}")
            break

        data = response.data
        if data and data.instance_code_list:
            all_ids.extend(data.instance_code_list)
            print(f"[SYNC {approval_type}] 第{page_num+1}页，获取{len(data.instance_code_list)}条（累计{len(all_ids)}条）")

        has_more = data.has_more if data else False
        page_token = data.page_token if data else None
        page_num += 1

    instance_ids = all_ids
    if not instance_ids:
        print(f"[SYNC {approval_type}] 无新数据")
        return 0

    count = 0
    for iid in instance_ids:
        detail_req = GetInstanceRequest.builder().instance_id(iid).build()
        detail_resp = client.approval.v4.instance.get(detail_req)
        if not detail_resp.success():
            print(f"  [SKIP] {iid}: {detail_resp.code}")
            continue

        inst = detail_resp.data

        # 审批人姓名
        approver_names = []
        if inst.task_list:
            for task in inst.task_list:
                uid = getattr(task, "user_id", "") or ""
                if uid:
                    approver_names.append(get_user_name(client, uid))

        # 申请人姓名
        user_name = get_user_name(client, inst.open_id or inst.user_id)

        # 类型特有字段
        try:
            detail, summary = handler(client, inst)
        except Exception as e:
            print(f"  [ERR] {inst.serial_number} handler failed: {e}")
            continue

        upsert_approval(
            approval_type=approval_type,
            instance_id=inst.instance_code,
            serial_number=inst.serial_number,
            applicant_id=inst.user_id,
            applicant_name=user_name,
            status=str(inst.status) if inst.status else "PENDING",
            form_data=json.loads(inst.form) if inst.form else [],
            detail=detail,
            current_approver=json.dumps(approver_names, ensure_ascii=False),
            created_at=inst.start_time,
        )
        count += 1
        print(f"  [OK] {inst.serial_number} - {user_name} - {inst.status} - {summary}")

    print(f"[SYNC {approval_type}] 完成，{count} 条")
    return count


def sync_all():
    """同步所有类型"""
    return {
        "purchase": sync_purchase(),
        "home_office": sync_home_office(),
        "leave": sync_leave(),
        "invoice": sync_invoice(),
        "expense": sync_expense(),
        "payment": sync_payment(),
        "seal": sync_seal(),
        "overtime": sync_overtime(),
    }


if __name__ == "__main__":
    sync_all()
