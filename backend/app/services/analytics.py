from datetime import date, datetime, timedelta
from typing import List, Optional, Set
from sqlalchemy.orm import Session
from sqlalchemy import case, func

from app.core.transfer import BUDGET_TOP_UP_TAG
from app.models.account import Account
from app.models.pocket import Pocket
from app.models.transaction import Transaction
from app.models.spending_budget import SpendingBudgetTopUp
from app.models.paycheck import PaycheckConfig, PaycheckBucket, PaycheckReceipt
from app.schemas.transaction import CycleBurnDay, SafeToSpendInfo

SUPPORTED_ACCOUNT_TYPES: Set[str] = {
    "operasional",
    "tagihan",
    "gajian",
    "tabungan",
    "investasi",
    "darurat",
    "ewallet",
}

PROTECTED_ACCOUNT_TYPES: Set[str] = {
    "tagihan",
    "tabungan",
    "investasi",
    "darurat",
}

SPENDING_ACCOUNT_TYPES: Set[str] = {
    "operasional",
    "ewallet",
}


def is_account_protected(acc_type: Optional[str]) -> bool:
    """Check if account type is protected from general operational safe-to-spend deductions."""
    if not acc_type:
        return False
    return acc_type.strip().lower() in PROTECTED_ACCOUNT_TYPES


def resolve_pocket_account(
    db: Session,
    user_id: int,
    user_accs: Optional[List[Account]] = None,
    cfg: Optional[PaycheckConfig] = None
) -> str:
    """
    Deterministically resolves the active operational pocket account for safe-to-spend.
    Protected accounts (tagihan, tabungan, investasi, darurat) and income hubs (gajian)
    are protected from accidental selection as the default operational pocket.
    """
    accounts_list: List[Account] = user_accs if user_accs is not None else db.query(Account).filter(Account.user_id == user_id).all()
    accounts_list = [account for account in accounts_list if not account.is_archived]
    user_acc_names = [a.name for a in accounts_list]

    if cfg is None:
        cfg = db.query(PaycheckConfig).filter(PaycheckConfig.user_id == user_id).first()

    if cfg and cfg.pocket_account and cfg.pocket_account in user_acc_names:
        return cfg.pocket_account

    op_acc = next((a for a in accounts_list if (a.type or "").strip().lower() == "operasional"), None)
    if op_acc:
        return op_acc.name

    ewallet_acc = next((a for a in accounts_list if (a.type or "").strip().lower() == "ewallet"), None)
    if ewallet_acc:
        return ewallet_acc.name

    non_protected = next(
        (a for a in accounts_list if (a.type or "").strip().lower() not in PROTECTED_ACCOUNT_TYPES and (a.type or "").strip().lower() != "gajian"),
        None
    )
    if non_protected:
        return non_protected.name

    # Fallback to first user account or default label
    if accounts_list:
        return accounts_list[0].name
    return "Rekening Utama"


def compute_safe_to_spend_metrics(
    db: Session,
    user_id: int,
    start_date: date,
    end_date: date,
    period_type: str,
    today_wib: date,
    user_accs: Optional[List[Account]] = None,
    cfg: Optional[PaycheckConfig] = None,
) -> SafeToSpendInfo:
    """
    Calculates deterministic Safe-to-Spend metrics and daily burn pace for a user.
    Guarantees that protected accounts (tagihan, tabungan, investasi, darurat) do NOT
    deplete the operational pocket budget unless explicitly designated or targeted.
    """
    accounts_list: List[Account] = user_accs if user_accs is not None else db.query(Account).filter(Account.user_id == user_id).all()
    if cfg is None:
        cfg = db.query(PaycheckConfig).filter(PaycheckConfig.user_id == user_id).first()

    cycle_start = start_date
    cycle_end = end_date
    total_days = max(1, (cycle_end - cycle_start).days + 1)

    if today_wib < cycle_start:
        day_of_cycle = 1
        days_remaining = total_days
    elif today_wib > cycle_end:
        day_of_cycle = total_days
        days_remaining = 0
    else:
        day_of_cycle = (today_wib - cycle_start).days + 1
        days_remaining = max(1, total_days - day_of_cycle + 1)

    cycle_days = cfg.cycle_days if cfg and cfg.cycle_days > 0 else 30
    cycle_type = cfg.cycle_type if cfg and cfg.cycle_type else "monthly_date"

    pocket_account = resolve_pocket_account(db, user_id, user_accs=accounts_list, cfg=cfg)

    # Income and payroll splits establish the cycle budget. Explicit top-ups
    # supplement it without replacing the fallback budget for older cycles.
    budget_top_up_flag = Transaction.raw_text.endswith(f" {BUDGET_TOP_UP_TAG}", autoescape=True)
    funded_in = (Transaction.type == "income") | (
        (Transaction.type == "transfer_in") & Transaction.raw_text.contains("[paycheck_receipt:") & ~budget_top_up_flag
    )
    budget_top_up = (Transaction.type == "transfer_in") & (Transaction.date <= today_wib) & budget_top_up_flag
    pocket_income, pocket_entries, pocket_transfers_out, pocket_top_ups = db.query(
        func.coalesce(func.sum(case((funded_in, Transaction.amount), else_=0)), 0),
        func.coalesce(func.sum(case((funded_in, 1), else_=0)), 0),
        func.coalesce(func.sum(case((Transaction.type == "transfer_out", Transaction.amount), else_=0)), 0),
        func.coalesce(func.sum(case((budget_top_up, Transaction.amount), else_=0)), 0),
    ).filter(
        Transaction.user_id == user_id,
        Transaction.account == pocket_account,
        Transaction.date >= cycle_start,
        Transaction.date <= cycle_end
    ).one()
    base_pocket_budget = int(pocket_income)
    if int(pocket_entries or 0) == 0 and cfg and not db.query(PaycheckReceipt.transaction_id).join(
        Transaction, Transaction.id == PaycheckReceipt.transaction_id,
    ).filter(
        PaycheckReceipt.user_id == user_id,
        Transaction.user_id == user_id,
        Transaction.type == "income",
        Transaction.date.between(cycle_start, cycle_end),
    ).first():
        p_bucket = db.query(PaycheckBucket).filter(
            PaycheckBucket.config_id == cfg.id,
            PaycheckBucket.account == pocket_account
        ).first()
        if not p_bucket:
            p_bucket = db.query(PaycheckBucket).filter(
                PaycheckBucket.config_id == cfg.id,
                func.lower(PaycheckBucket.account) == pocket_account.lower()
            ).first()

        if p_bucket and p_bucket.fixed_amount and p_bucket.fixed_amount > 0:
            base_pocket_budget = int(p_bucket.fixed_amount)
        else:
            pct = (float(p_bucket.percentage) / 100.0) if (p_bucket and p_bucket.percentage is not None) else 0.5
            salary = getattr(cfg, "total_salary", None)
            salary = salary if (salary and salary > 0) else 0
            if salary > 0:
                base_pocket_budget = int(round(float(salary) * float(pct)))
            elif accounts_list:
                all_inc = db.query(
                    func.coalesce(func.sum(Transaction.amount), 0)
                ).filter(
                    Transaction.user_id == user_id,
                    Transaction.type == "income",
                    ~db.query(PaycheckReceipt.transaction_id).filter(
                        PaycheckReceipt.transaction_id == Transaction.id,
                    ).exists(),
                    Transaction.date >= cycle_start,
                    Transaction.date <= cycle_end
                ).scalar() or 0
                if all_inc > 0:
                    base_pocket_budget = int(round(float(all_inc) * float(pct)))
    base_pocket_budget = max(0, base_pocket_budget + int(pocket_top_ups) - int(pocket_transfers_out))

    pocket_budget = base_pocket_budget if period_type == "cycle" else int(base_pocket_budget / cycle_days * total_days)

    # Safe-to-Spend pocket role filtering:
    # Resolve pockets configured on pocket_account
    pocket_acc_obj = next((a for a in accounts_list if a.name.lower() == pocket_account.lower()), None)
    if period_type == "cycle" and pocket_acc_obj:
        manual_top_ups = db.query(func.coalesce(func.sum(SpendingBudgetTopUp.amount), 0)).filter(
            SpendingBudgetTopUp.user_id == user_id,
            SpendingBudgetTopUp.account_id == pocket_acc_obj.id,
            SpendingBudgetTopUp.cycle_start == cycle_start,
        ).scalar()
        pocket_budget += int(manual_top_ups)
    account_pockets = []
    if pocket_acc_obj:
        account_pockets = db.query(Pocket).filter(
            Pocket.user_id == user_id,
            Pocket.account_id == pocket_acc_obj.id,
            Pocket.is_active == True,
        ).all()
    if not account_pockets and any(k in pocket_account.lower() for k in ["kantong", "pocket", "jago"]):
        account_pockets = db.query(Pocket).filter(
            Pocket.user_id == user_id,
            Pocket.account_id == None,
            Pocket.is_active == True,
        ).all()

    expenses_on_pocket_acc = db.query(Transaction).filter(
        Transaction.user_id == user_id,
        Transaction.account == pocket_account,
        Transaction.type == "expense",
        Transaction.date >= cycle_start,
        Transaction.date <= cycle_end
    ).all()

    has_non_operasional_pockets = any(p.role != "operasional" for p in account_pockets)
    if has_non_operasional_pockets and account_pockets:
        from app.api.v1.endpoints.pockets import classify_pocket_transaction_for_account
        from app.services.subscription_payments import payment_pocket_slugs
        pocket_by_slug = {p.slug: p for p in account_pockets}
        payment_pockets = payment_pocket_slugs(db, user_id, account_pockets)

        def is_operational(tx) -> bool:
            matched_p = pocket_by_slug.get(classify_pocket_transaction_for_account(tx, account_pockets, payment_pockets))
            return (matched_p.role if matched_p else "operasional") == "operasional"
    else:
        def is_operational(tx) -> bool:
            return True

    def daily_spend(transactions) -> dict[str, int]:
        totals: dict[str, int] = {}
        for tx in transactions:
            if is_operational(tx):
                totals[str(tx.date)] = totals.get(str(tx.date), 0) + int(tx.amount)
        return totals

    spent_by_date = daily_spend(expenses_on_pocket_acc)
    pocket_spent = sum(spent_by_date.values())

    # An allowance cannot spend reserved pockets or exceed actual cash.
    from app.core.ledger import signed_amount
    cash = db.query(func.coalesce(func.sum(signed_amount()), 0)).filter(
        Transaction.user_id == user_id, Transaction.account == pocket_account,
        Transaction.date <= min(today_wib, cycle_end),
    ).scalar()
    spendable = max(0, int(cash or 0))
    if account_pockets and pocket_acc_obj:
        from app.api.v1.endpoints.pockets import compute_pockets_summary
        pocket_summary = compute_pockets_summary(
            db, user_id, pocket_acc_obj.id, cycle_start, cycle_end,
            persist=False, balance_through=min(today_wib, cycle_end),
        )
        reserved = sum(max(0, p.balance) for p in pocket_summary.pockets if p.role != "operasional")
        spendable = max(0, spendable - reserved)
    pocket_remaining = min(max(0, pocket_budget - pocket_spent), spendable)
    unbudgeted_cash = max(0, spendable - pocket_remaining)

    # The day's limit is set in the morning: today's spending lowers what is left today, not the limit itself.
    today_spent = spent_by_date.get(str(today_wib), 0) if days_remaining > 0 and cycle_start <= today_wib <= cycle_end else 0
    morning_remaining = min(max(0, pocket_budget - (pocket_spent - today_spent)), spendable + today_spent)

    if days_remaining > 0:
        safe_daily = int(morning_remaining / days_remaining)
    elif pocket_remaining > 0:
        overdue_days = max(1, (today_wib - cycle_end).days)
        grace_divisor = max(1, 3 - overdue_days + 1)
        safe_daily = int(pocket_remaining / grace_divisor)
    else:
        safe_daily = 0

    ideal_daily_rate = pocket_budget / total_days
    ideal_pace_today = int(round(ideal_daily_rate * day_of_cycle / 100) * 100)

    if pocket_spent < ideal_pace_today * 0.9:
        pace_status = "ahead"
    elif pocket_spent <= ideal_pace_today * 1.1:
        pace_status = "on_track"
    else:
        pace_status = "warning"

    burn_chart: List[CycleBurnDay] = []
    cumulative = 0
    for d in range(1, total_days + 1):
        day_date = cycle_start + timedelta(days=d-1)
        day_str = str(day_date)
        day_spent = spent_by_date.get(day_str, 0)
        day_ideal = int(round(ideal_daily_rate * d / 100) * 100)

        if day_date <= today_wib:
            cumulative += day_spent
            burn_chart.append(CycleBurnDay(
                day=d,
                date=day_str,
                spent=day_spent,
                cumulative_spent=cumulative,
                ideal_pace=day_ideal
            ))
        else:
            burn_chart.append(CycleBurnDay(
                day=d,
                date=day_str,
                spent=0,
                cumulative_spent=cumulative,
                ideal_pace=day_ideal
            ))

    projection = None
    if period_type == "cycle" and cycle_start <= today_wib < cycle_end:
        from app.services.spend_forecast import HISTORY_DAYS, forecast
        history_start = cycle_start - timedelta(days=HISTORY_DAYS)
        earlier = daily_spend(db.query(Transaction).filter(
            Transaction.user_id == user_id,
            Transaction.account == pocket_account,
            Transaction.type == "expense",
            Transaction.date >= history_start,
            Transaction.date < cycle_start,
        ).all())
        first_day = db.query(func.min(Transaction.date)).filter(Transaction.user_id == user_id).scalar()
        history_from = max(history_start, first_day) if first_day else cycle_start
        history = [earlier.get(str(history_from + timedelta(days=i)), 0) for i in range((cycle_start - history_from).days)]
        current = [day.spent for day in burn_chart if day.date <= str(today_wib)]
        projection = forecast(current, history, total_days)

    return SafeToSpendInfo(
        cycle_start=cycle_start,
        cycle_end=cycle_end,
        cycle_type=cycle_type,
        cycle_days=total_days if period_type == "cycle" else cycle_days,
        pocket_account=pocket_account,
        day_of_cycle=day_of_cycle,
        days_remaining=days_remaining,
        pocket_budget=pocket_budget,
        pocket_spent=pocket_spent,
        pocket_remaining=pocket_remaining,
        unbudgeted_cash=unbudgeted_cash,
        safe_daily=safe_daily,
        today_spent=today_spent,
        pace_status=pace_status,
        ideal_pace_today=ideal_pace_today,
        burn_chart=burn_chart,
        projected_spent=projection.expected if projection else None,
        projected_low=projection.low if projection else None,
        projected_high=projection.high if projection else None,
    )
