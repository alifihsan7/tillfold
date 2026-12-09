import json
import math
import re
from datetime import date, datetime, timezone, timedelta

from fastapi import HTTPException
from sqlalchemy import Boolean, Date, DateTime, Float, Integer, String
from sqlalchemy.orm import Session

from app.core.transfer import find_paired_transfer
from app.core.ledger import POSITIVE_TYPES, NEGATIVE_TYPES
from app.db.pocket_schema import legacy_allocation
from app.models.account import Account
from app.models.category import Category
from app.models.goal import Goal
from app.models.internal_loan import InternalLoan
from app.models.pocket import Pocket, PocketMutation
from app.models.paycheck import (
    LegacyPaycheckCycle, PaycheckBucket, PaycheckConfig, PaycheckCycle,
    PaycheckReceipt, PaycheckSession, PaycheckTemplateAllocation,
)
from app.models.subscription import Subscription, SubscriptionPayment
from app.models.spending_budget import SpendingBudgetTopUp
from app.models.transaction import Transaction
from app.models.fund_holding import FundHolding
from app.models.user import User
from app.schemas.paycheck import PaycheckStep
from pydantic import ValidationError


MODELS = {
    "accounts": Account, "categories": Category, "transactions": Transaction,
    "subscriptions": Subscription, "goals": Goal, "paycheck_configs": PaycheckConfig,
    "paycheck_buckets": PaycheckBucket, "paycheck_sessions": PaycheckSession,
    "paycheck_cycles": PaycheckCycle, "legacy_paycheck_cycles": LegacyPaycheckCycle,
    "paycheck_receipts": PaycheckReceipt, "pockets": Pocket,
    "subscription_payments": SubscriptionPayment,
    "internal_loans": InternalLoan, "pocket_mutations": PocketMutation,
    "spending_budget_top_ups": SpendingBudgetTopUp,
    "paycheck_template_allocations": PaycheckTemplateAllocation,
    "fund_holdings": FundHolding,
}
MAX_BYTES = 25 * 1024 * 1024
TAG = re.compile(r"\[(pair_id|paycheck_receipt):(\d+)\]")
LOAN_TAG = re.compile(r"\[(internal_loan_(?:id|settle_id|reversal_id|reversal_of)):(\d+)\]")
LOAN_SECTIONS = {"internal_loans", "pocket_mutations"}
POCKET_FIELDS = (
    ("transactions", "pocket_id", "pockets"),
    ("categories", "pocket_id", "pockets"),
    ("goals", "pocket_id", "pockets"),
    ("subscriptions", "pocket_id", "pockets"),
    ("internal_loans", "source_account_id", "accounts"),
    ("internal_loans", "target_account_id", "accounts"),
    ("internal_loans", "source_pocket_id", "pockets"),
    ("internal_loans", "target_pocket_id", "pockets"),
    ("pocket_mutations", "account_id", "accounts"),
    ("pocket_mutations", "pocket_id", "pockets"),
    ("pocket_mutations", "counterpart_pocket_id", "pockets"),
    ("pocket_mutations", "transaction_id", "transactions"),
    ("fund_holdings", "account_id", "accounts"),
    ("fund_holdings", "anchor_tx_id", "transactions"),
)


def invalid():
    raise HTTPException(400, "File backup tidak valid atau relasi datanya tidak lengkap.")


def scoped(db, model, user_id):
    if model is PaycheckBucket:
        return db.query(model).filter(model.config_id.in_(
            db.query(PaycheckConfig.id).filter(PaycheckConfig.user_id == user_id),
        ))
    if model is PaycheckCycle:
        return db.query(model).filter(model.session_id.in_(
            db.query(PaycheckSession.id).filter(PaycheckSession.user_id == user_id),
        ))
    return db.query(model).filter(model.user_id == user_id)


def fields(model):
    return [column for column in model.__table__.columns if column.name != "user_id"]


def export_backup(db: Session, user_id: int):
    data = {}
    for name, model in MODELS.items():
        rows = []
        for obj in scoped(db, model, user_id).order_by(*model.__table__.primary_key.columns):
            row = {}
            for column in fields(model):
                value = getattr(obj, column.name)
                row[column.name] = value.isoformat() if isinstance(value, (date, datetime)) else value
            if model is Transaction and obj.type in ("transfer_in", "transfer_out"):
                pair = find_paired_transfer(db, obj)
                if pair:
                    raw = row["raw_text"] or ""
                    if re.search(r"\[pair_id:\d+\]", raw):
                        row["raw_text"] = re.sub(r"\[pair_id:\d+\]", f"[pair_id:{pair.id}]", raw)
                    else:
                        row["raw_text"] = f"[pair_id:{pair.id}] {raw}"
            rows.append(row)
        data[name] = rows
    return {"format": "tillfold-backup", "version": 13,
            "exported_at": datetime.now(timezone.utc).isoformat(), "data": data}


def decode_value(column, value):
    if value is None:
        if not column.nullable:
            invalid()
        return None
    kind = column.type
    if isinstance(kind, Boolean):
        if type(value) is not bool:
            invalid()
    elif isinstance(kind, Integer):
        if type(value) is not int or not -(2**63) <= value < 2**63:
            invalid()
        if column.name in ("id", "account_id", "subscription_id", "config_id", "session_id", "transaction_id") and value <= 0:
            invalid()
    elif isinstance(kind, Float):
        if type(value) not in (int, float) or not math.isfinite(value):
            invalid()
    elif isinstance(kind, DateTime):
        if not isinstance(value, str):
            invalid()
        try:
            return datetime.fromisoformat(value)
        except ValueError:
            invalid()
    elif isinstance(kind, Date):
        if not isinstance(value, str):
            invalid()
        try:
            return date.fromisoformat(value)
        except ValueError:
            invalid()
    elif isinstance(kind, String):
        if not isinstance(value, str) or (kind.length and len(value) > kind.length):
            invalid()
    return value


def json_rows(value):
    try:
        rows = json.loads(value)
    except (ValueError, TypeError, RecursionError):
        invalid()
    if not isinstance(rows, list) or any(not isinstance(row, dict) for row in rows):
        invalid()
    return rows


def legacy_bill_links(data):
    """Before version 12 a pocket pointed at one bill; newer backups store the pocket on each bill instead."""
    pockets, bills = data["pockets"], data["subscriptions"]
    if not isinstance(pockets, list) or not isinstance(bills, list):
        invalid()
    links, moved_pockets = {}, []
    for row in pockets:
        if not isinstance(row, dict):
            invalid()
        row = dict(row)
        bill_id = row.pop("subscription_id", None)
        if bill_id is not None:
            if type(bill_id) is not int or bill_id in links:
                invalid()
            links[bill_id] = row.get("id")
        moved_pockets.append(row)
    moved_bills = [{**row, "pocket_id": links.get(row.get("id"))} if isinstance(row, dict) else row for row in bills]
    return {**data, "pockets": moved_pockets, "subscriptions": moved_bills}


def validate_backup(payload):
    if not isinstance(payload, dict) or payload.get("format") != "tillfold-backup" or type(payload.get("version")) is not int or payload["version"] not in range(1, 14):
        invalid()
    version = payload["version"]
    data = payload.get("data")
    if isinstance(data, dict) and version < 13:
        if data.get("fund_holdings"):
            invalid()
        data = {**data, "fund_holdings": []}
    if isinstance(data, dict) and version < 9:
        if data.get("paycheck_template_allocations"):
            invalid()
        data = {**data, "paycheck_template_allocations": []}
    if isinstance(data, dict) and version < 8:
        if data.get("spending_budget_top_ups"):
            invalid()
        data = {**data, "spending_budget_top_ups": []}
    if isinstance(data, dict) and version < 5:
        if LOAN_SECTIONS.intersection(data):
            invalid()
        data = {**data, **dict.fromkeys(LOAN_SECTIONS, [])}
    if isinstance(data, dict) and version in (1, 2):
        if set(data) == set(MODELS) - {"subscription_payments"}:
            data = {**data, "subscription_payments": []}
        elif data.get("subscription_payments"):
            invalid()
    if not isinstance(data, dict) or set(data) != set(MODELS):
        invalid()
    if version < 12:
        data = legacy_bill_links(data)
    parsed = {}
    count = 0
    for name, model in MODELS.items():
        if not isinstance(data[name], list):
            invalid()
        count += len(data[name])
        if count > 100_000:
            invalid()
        columns = fields(model)
        legacy_fields = set()
        if model is Pocket:
            if version < 6:
                legacy_fields.add("allocation_amount")
            if version < 7:
                legacy_fields.add("allocation_start_date")
        required = {column.name for column in columns if column.name not in legacy_fields}
        rows, keys = [], set()
        for row in data[name]:
            if model is Transaction and isinstance(row, dict) and version < 5:
                row = {"pocket_id": None, **row}
            if model is Category and isinstance(row, dict) and version < 10:
                row = {"pocket_id": None, **row}
            if model is Goal and isinstance(row, dict) and version < 11:
                row = {"pocket_id": None, **row}
            if model is Account and isinstance(row, dict) and payload["version"] < 4:
                if row.get("is_archived"):
                    invalid()
                row = {**row, "is_archived": False}
            if not isinstance(row, dict) or set(row) != required:
                invalid()
            decoded = {column.name: decode_value(column, row[column.name]) for column in columns if column.name in required}
            if model is Pocket and version < 6:
                decoded["allocation_amount"] = legacy_allocation(decoded["slug"], decoded["target_amount"])
            key = tuple(decoded[column.name] for column in model.__table__.primary_key.columns if column.name != "user_id")
            if key in keys:
                invalid()
            keys.add(key)
            rows.append(decoded)
        parsed[name] = rows
    indexes = {name: {row["id"]: row for row in rows} for name, rows in parsed.items() if rows and "id" in rows[0]}
    for name, field, target in [
        ("paycheck_buckets", "config_id", "paycheck_configs"),
        ("paycheck_cycles", "session_id", "paycheck_sessions"),
        ("paycheck_receipts", "transaction_id", "transactions"),
        ("pockets", "account_id", "accounts"),
        ("subscription_payments", "subscription_id", "subscriptions"),
        ("subscription_payments", "transaction_id", "transactions"),
        ("spending_budget_top_ups", "account_id", "accounts"),
        ("paycheck_template_allocations", "account_id", "accounts"),
        *POCKET_FIELDS,
    ]:
        for row in parsed[name]:
            if row[field] is not None and row[field] not in indexes.get(target, {}):
                invalid()
    template = parsed["paycheck_template_allocations"]
    if (len(template) > 100 or any(row["amount"] <= 0 for row in template)
            or sum(row["amount"] for row in template) > 9_000_000_000_000_000):
        invalid()
    funds = parsed["fund_holdings"]
    if (len({row["account_id"] for row in funds}) != len(funds)
            or any(not (row["units"] > 0 and row["nav"] > 0 and -50 <= row["annual_yield"] <= 50) for row in funds)):
        invalid()
    request_ids = set()
    for row in parsed["spending_budget_top_ups"]:
        if not 0 < row["amount"] <= 9_000_000_000_000_000 or not re.fullmatch(r"[0-9a-f-]{36}", row["request_id"]):
            invalid()
        if row["request_id"] in request_ids:
            invalid()
        request_ids.add(row["request_id"])
    for loan in parsed["internal_loans"]:
        if not 0 <= loan["remaining_amount"] <= loan["amount"] or loan["amount"] <= 0:
            invalid()
        if loan["status"] not in ("active", "settled", "cancelled"):
            invalid()
        if (loan["status"] == "settled") != (loan["remaining_amount"] == 0):
            invalid()
        for side in ("source", "target"):
            pocket_id = loan[f"{side}_pocket_id"]
            if pocket_id is not None and indexes["pockets"][pocket_id]["account_id"] != loan[f"{side}_account_id"]:
                invalid()
    for mutation in parsed["pocket_mutations"]:
        if indexes["pockets"][mutation["pocket_id"]]["account_id"] not in (None, mutation["account_id"]):
            invalid()
    if parsed["accounts"] and all(row["is_archived"] for row in parsed["accounts"]):
        invalid()
    if len(parsed["paycheck_configs"]) > 1:
        invalid()
    if len({row["name"] for row in parsed["accounts"]}) != len(parsed["accounts"]):
        invalid()
    if len({(row["name"], row["type"]) for row in parsed["categories"]}) != len(parsed["categories"]):
        invalid()
    if len({row["slug"] for row in parsed["pockets"]}) != len(parsed["pockets"]):
        invalid()
    paid_transactions, paid_periods = set(), set()
    for payment in parsed["subscription_payments"]:
        tx = indexes["transactions"][payment["transaction_id"]]
        period = (payment["subscription_id"], payment["period_key"])
        if payment["transaction_id"] in paid_transactions or (payment["subscription_id"] is not None and period in paid_periods):
            invalid()
        paid_transactions.add(payment["transaction_id"])
        paid_periods.add(period)
        if tx["type"] != "expense" or (tx["amount"], tx["account"], tx["date"]) != (payment["amount"], payment["account"], payment["paid_date"]):
            invalid()
    for row in parsed["transactions"]:
        if row["type"] not in (*POSITIVE_TYPES, *NEGATIVE_TYPES):
            invalid()
    for row in parsed["paycheck_sessions"]:
        for step in json_rows(row["steps_json"]):
            try:
                PaycheckStep.model_validate(step, strict=True)
            except ValidationError:
                invalid()
            tx_id = step.get("transaction_id")
            if tx_id is not None and type(tx_id) is not int:
                invalid()
    for row in parsed["paycheck_receipts"]:
        if indexes["transactions"][row["transaction_id"]]["type"] != "income":
            invalid()
        allocations = json_rows(row["allocations_json"])
        seen = set()
        for allocation in allocations:
            if set(allocation) != {"account_id", "amount", "transfer_id"}:
                invalid()
            if type(allocation["account_id"]) is not int or type(allocation["amount"]) is not int or allocation["amount"] < 0:
                invalid()
            if allocation["account_id"] in seen:
                invalid()
            seen.add(allocation["account_id"])
            if allocation["transfer_id"] is not None and type(allocation["transfer_id"]) is not int:
                invalid()
        if sum(item["amount"] for item in allocations) > indexes["transactions"][row["transaction_id"]]["amount"]:
            invalid()
    if version < 7:
        # Legacy allocations describe a cycle budget. Anchor them to the cycle
        # at export time so restoring them does not deduct older spending again.
        from zoneinfo import ZoneInfo
        from app.core.config import settings
        from app.api.v1.endpoints.analytics import get_monthly_date_bounds
        try:
            reference = datetime.fromisoformat(payload["exported_at"]).astimezone(ZoneInfo(settings.TIMEZONE)).date()
        except (KeyError, ValueError, TypeError):
            reference = datetime.now(ZoneInfo(settings.TIMEZONE)).date()
        cfg = next(iter(parsed["paycheck_configs"]), {})
        days = max(1, cfg.get("cycle_days") or 30)
        if cfg.get("cycle_type", "monthly_date") == "monthly_date":
            start, _ = get_monthly_date_bounds(reference, cfg.get("paycheck_day") or 25)
        else:
            anchor = cfg.get("cycle_start_date") or reference.replace(day=1)
            start = anchor + timedelta(days=((reference - anchor).days // days) * days)
        recorded = [(row["start_date"], row["end_date"]) for row in parsed["legacy_paycheck_cycles"]]
        sessions = {row["id"]: row for row in parsed["paycheck_sessions"]}
        recorded.extend((sessions[row["session_id"]]["date"], row["end_date"]) for row in parsed["paycheck_cycles"]
                        if sessions[row["session_id"]]["status"] != "cancelled")
        recorded.extend((indexes["transactions"][row["transaction_id"]]["date"], row["cycle_end"])
                        for row in parsed["paycheck_receipts"] if row["cycle_end"] is not None)
        start = max((day for day, end in recorded if day <= reference <= end), default=start)
        for row in parsed["pockets"]:
            row["allocation_start_date"] = start
    return parsed


def summary(data):
    balances = {row["name"]: 0 for row in data["accounts"]}
    for row in data["transactions"]:
        sign = 1 if row["type"] in POSITIVE_TYPES else -1
        balances[row["account"]] = balances.get(row["account"], 0) + sign * row["amount"]
    return {"counts": {name: len(rows) for name, rows in data.items()},
            "total_balance": sum(balances.values()), "balances": balances}


def restore_backup(db: Session, user: User, data):
    db.query(User).filter(User.id == user.id).with_for_update().one()
    populated = any(scoped(db, model, user.id).first() is not None for model in (
        Transaction, Subscription, Goal, PaycheckSession, PaycheckReceipt, LegacyPaycheckCycle, SubscriptionPayment,
        InternalLoan, PocketMutation, SpendingBudgetTopUp, FundHolding,
    ))
    from app.api.v1.endpoints.accounts import DEFAULT_ACCOUNTS
    from app.api.v1.endpoints.pockets import DEFAULT_POCKET_SPECS

    default_accounts = {spec["name"]: spec for spec in DEFAULT_ACCOUNTS}
    accounts = scoped(db, Account, user.id).all()
    seeded_accounts = {account.id for account in accounts
                       if account.name in default_accounts and not account.is_archived
                       and all(getattr(account, key) == value for key, value in default_accounts[account.name].items())}
    if accounts and (len(accounts) != len(default_accounts) or len(seeded_accounts) != len(accounts)):
        populated = True
    defaults = {spec["slug"]: spec for spec in DEFAULT_POCKET_SPECS}
    for pocket in scoped(db, Pocket, user.id):
        spec = defaults.get(pocket.slug)
        if pocket.account_id in seeded_accounts and pocket.slug == f"utama-{pocket.account_id}":
            spec = defaults.get("utama")
        if (not spec or (pocket.account_id is not None and pocket.account_id not in seeded_accounts)
                or pocket.name != spec["name"] or pocket.role != spec.get("role", "operasional")
                or pocket.target_amount != spec["default_target"] or (pocket.allocation_amount or 0) != spec["default_target"]
                or not pocket.is_active):
            populated = True
    if populated:
        raise HTTPException(409, "Restore hanya tersedia untuk akun dengan data keuangan kosong.")
    # A new account may already have seeded categories and paycheck defaults.
    scoped(db, Pocket, user.id).delete(synchronize_session="fetch")
    scoped(db, PaycheckBucket, user.id).delete(synchronize_session="fetch")
    scoped(db, PaycheckConfig, user.id).delete(synchronize_session="fetch")
    scoped(db, PaycheckTemplateAllocation, user.id).delete(synchronize_session="fetch")
    scoped(db, Category, user.id).delete(synchronize_session="fetch")
    scoped(db, Account, user.id).delete(synchronize_session="fetch")
    maps = {}
    for name, model in MODELS.items():
        maps[name] = {}
        for original in data[name]:
            row = dict(original)
            old_id = row.pop("id", None)
            if "user_id" in model.__table__.columns:
                row["user_id"] = user.id
            if name == "paycheck_buckets":
                row["config_id"] = maps["paycheck_configs"][row["config_id"]]
            elif name == "paycheck_cycles":
                row["session_id"] = maps["paycheck_sessions"][row["session_id"]]
            elif name == "paycheck_receipts":
                row["transaction_id"] = maps["transactions"][row["transaction_id"]]
                allocations = json_rows(row["allocations_json"])
                for item in allocations:
                    item["account_id"] = maps["accounts"].get(item["account_id"], -abs(item["account_id"]))
                    item["transfer_id"] = maps["transactions"].get(item["transfer_id"])
                row["allocations_json"] = json.dumps(allocations)
            elif name == "paycheck_sessions":
                steps = json_rows(row["steps_json"])
                for step in steps:
                    step["transaction_id"] = maps["transactions"].get(step.get("transaction_id"))
                row["steps_json"] = json.dumps(steps)
            elif name == "pockets":
                if row["account_id"] is not None:
                    row["account_id"] = maps["accounts"][row["account_id"]]
            elif name == "subscription_payments":
                row["transaction_id"] = maps["transactions"][row["transaction_id"]]
                if row["subscription_id"] is not None:
                    row["subscription_id"] = maps["subscriptions"][row["subscription_id"]]
            elif name in ("spending_budget_top_ups", "paycheck_template_allocations"):
                row["account_id"] = maps["accounts"][row["account_id"]]
            for owner, field, target in POCKET_FIELDS:
                if owner == name:
                    row[field] = maps.get(target, {}).get(row[field])
            obj = model(**row)
            db.add(obj)
            db.flush()
            if old_id is not None:
                maps[name][old_id] = obj.id
    # Categories, goals and bills are restored before pockets, so their links are filled in afterwards.
    for name, model in (("categories", Category), ("goals", Goal), ("subscriptions", Subscription)):
        for original in data[name]:
            if original["pocket_id"] is not None:
                db.get(model, maps[name][original["id"]]).pocket_id = maps["pockets"].get(original["pocket_id"])
    for original in data["transactions"]:
        tx = db.get(Transaction, maps["transactions"][original["id"]])
        tx.pocket_id = maps["pockets"].get(original["pocket_id"])
        if original["raw_text"]:
            def remap(match):
                target = maps["transactions"].get(int(match[2]))
                return f"[{match[1]}:{target}]" if target is not None else ""
            def remap_loan(match):
                section = "transactions" if match[1] == "internal_loan_reversal_of" else "internal_loans"
                target = maps[section].get(int(match[2]))
                if target is None:
                    return f"[archived_{match[1]}:{match[2]}]"
                return f"[{match[1]}:{target}]"

            raw = TAG.sub(remap, original["raw_text"])
            tx.raw_text = LOAN_TAG.sub(remap_loan, raw) if tx.is_internal_loan_transfer else raw
    user.is_onboarded = True
    db.flush()
    result = summary(export_backup(db, user.id)["data"])
    if result != summary(data):
        raise HTTPException(400, "Saldo atau jumlah data hasil restore tidak cocok.")
    db.commit()
    return result
