import logging
from typing import Optional
from datetime import datetime, date, timedelta
import zoneinfo
import calendar

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, case, desc

from app.db.session import get_db
from app.models.transaction import Transaction
from app.core.ledger import POSITIVE_TYPES, NEGATIVE_TYPES, is_earned_income, is_opening_balance
from app.models.paycheck import PaycheckConfig, PaycheckBucket
from app.services.paycheck_cycles import inside_recorded_cycle, legacy_cycle_covers, recorded_cycle_ends, salary_distribution
from app.models.account import Account
from app.models.user import User
from app.models.spending_budget import SpendingBudgetTopUp
from app.api.deps import get_current_user
from app.schemas.transaction import (
    MonthlySummary,
    CategorySummary,
    AccountCategorySpend,
    AccountBalance,
    DailyTrendItem,
    CycleBurnDay,
    SafeToSpendInfo,
    SpendingBudgetTopUpRequest,
)
from app.services.analytics import compute_safe_to_spend_metrics, resolve_pocket_account
from app.core.config import settings

router = APIRouter()
logger = logging.getLogger(__name__)
WIB = zoneinfo.ZoneInfo(settings.TIMEZONE)

# Period labels are shown verbatim in the UI: Indonesian month names (strftime
# follows the server locale), sentence case, and at most one bracket.
ID_MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]
ID_MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli",
             "Agustus", "September", "Oktober", "November", "Desember"]


def format_period_range(start: date, end: date) -> str:
    """9–22 Nov 2026, 26 Okt – 8 Nov 2026, or 28 Des 2026 – 10 Jan 2027."""
    def day_month(d: date) -> str:
        return f"{d.day} {ID_MONTHS_SHORT[d.month - 1]}"
    if start.year != end.year:
        return f"{day_month(start)} {start.year} – {day_month(end)} {end.year}"
    if start.month != end.month:
        return f"{day_month(start)} – {day_month(end)} {end.year}"
    return f"{start.day}–{day_month(end)} {end.year}"


def period_label(prefix: str, start: date, end: date) -> str:
    return f"{prefix} · {format_period_range(start, end)}"


def cycle_label_prefix(cycle_type: str, cycle_days: int, paycheck_day: int) -> str:
    if cycle_type == "monthly_date":
        return f"Siklus bulanan, gajian tgl {paycheck_day}"
    if cycle_days == 30 or cycle_type == "monthly":
        return "Siklus bulanan"
    if cycle_days == 14 or cycle_type == "biweekly":
        return "Siklus 2 mingguan"
    if cycle_days == 7 or cycle_type == "weekly":
        return "Siklus mingguan"
    return f"Siklus {cycle_days} hari"

def get_monthly_date_bounds(ref_date: date, payday: int) -> tuple[date, date]:
    """
    Returns (cycle_start, cycle_end) for a recurring payday (1-31).
    Clamps day to max days of month if necessary.
    """
    last_day = calendar.monthrange(ref_date.year, ref_date.month)[1]
    if ref_date.day >= min(payday, last_day):
        start_year, start_month = ref_date.year, ref_date.month
    else:
        if ref_date.month == 1:
            start_year, start_month = ref_date.year - 1, 12
        else:
            start_year, start_month = ref_date.year, ref_date.month - 1
            
    _, max_days_start = calendar.monthrange(start_year, start_month)
    start_date = date(start_year, start_month, min(payday, max_days_start))
    
    if start_month == 12:
        next_year, next_month = start_year + 1, 1
    else:
        next_year, next_month = start_year, start_month + 1
        
    _, max_days_next = calendar.monthrange(next_year, next_month)
    end_date = date(next_year, next_month, min(payday, max_days_next)) - timedelta(days=1)
    return start_date, end_date

def list_available_cycles(db: Session, user_id: int, today_wib: date) -> list[dict]:
    cfg = db.query(PaycheckConfig).filter(PaycheckConfig.user_id == user_id).first()
    cycle_days = cfg.cycle_days if cfg and cfg.cycle_days > 0 else 14
    cycle_type = cfg.cycle_type if cfg and cfg.cycle_type else "biweekly"
    anchor_start = cfg.cycle_start_date if cfg and cfg.cycle_start_date else None
    paycheck_day = cfg.paycheck_day if cfg and cfg.paycheck_day else (anchor_start.day if anchor_start else 25)

    label_prefix = cycle_label_prefix(cycle_type, cycle_days, paycheck_day)

    paycheck_rows = db.query(Transaction.date).filter(
        Transaction.user_id == user_id,
        Transaction.type == "income",
        ~legacy_cycle_covers(db, user_id),
        Transaction.category.in_(["Gajian", "Gaji", "Pemasukan", "Uang Saku Ortu", "Income"]) | Transaction.description.ilike("%gajian%") | Transaction.description.ilike("%pemasukan%")
    ).order_by(Transaction.date.desc()).distinct().all()

    cycle_ends = recorded_cycle_ends(db, user_id)
    paycheck_dates = sorted({row.date for row in paycheck_rows} | cycle_ends.keys(), reverse=True)
    cycles = []
    # Jika tidak ada riwayat gajian, gunakan anchor onboarding atau hari ini
    if not paycheck_dates:
        if cycle_type == "monthly_date":
            default_start, default_end = get_monthly_date_bounds(today_wib, paycheck_day)
        else:
            default_start = anchor_start or today_wib
            default_end = default_start + timedelta(days=cycle_days - 1)
        cycles.append({
            "id": f"cycle_{default_start}",
            "type": "cycle",
            "start": str(default_start),
            "end": str(default_end),
            "label": period_label(label_prefix, default_start, default_end),
            "is_current": False
        })
    else:
        seen_starts = set()
        for paycheck_date in paycheck_dates:
            if inside_recorded_cycle(paycheck_date, cycle_ends):
                continue
            cycle_label = label_prefix
            if paycheck_date in cycle_ends:
                c_start, c_end = paycheck_date, cycle_ends[paycheck_date]
            elif cycle_type == "monthly_date":
                c_start, c_end = get_monthly_date_bounds(paycheck_date, paycheck_day)
            else:
                c_start = paycheck_date
                c_end = c_start + timedelta(days=cycle_days - 1)
            if c_start in cycle_ends:
                c_end = cycle_ends[c_start]
                cycle_label = f"Siklus {(c_end - c_start).days + 1} hari"
            if c_start in seen_starts:
                continue
            seen_starts.add(c_start)
            cycles.append({
                "id": f"cycle_{c_start}",
                "type": "cycle",
                "start": str(c_start),
                "end": str(c_end),
                "label": period_label(cycle_label, c_start, c_end),
                "is_current": False
            })

    cycles.sort(key=lambda cycle: cycle["start"], reverse=True)
    today_key = today_wib.isoformat()
    current_cycle = next((cycle for cycle in cycles if cycle["start"] <= today_key <= cycle["end"]), None)
    if current_cycle:
        current_cycle["is_current"] = True
        current_cycle["label"] += " · berjalan"
    return cycles


@router.post("/spending-budget/top-up", response_model=SafeToSpendInfo)
def top_up_spending_budget(
    payload: SpendingBudgetTopUpRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    today = datetime.now(WIB).date()
    # Transfer writes also lock the affected accounts before changing their balances.
    account = db.query(Account).filter(
        Account.user_id == current_user.id, Account.name == payload.account, Account.is_archived.is_(False),
    ).with_for_update().first()
    if not account or resolve_pocket_account(db, current_user.id) != account.name:
        raise HTTPException(409, "Rekening belanja berubah. Muat ulang ringkasan.")
    active_cycle = next((cycle for cycle in list_available_cycles(db, current_user.id, today) if cycle["is_current"]), None)
    if not active_cycle or active_cycle["start"] != payload.cycle_start.isoformat():
        raise HTTPException(409, "Siklus belanja berubah. Muat ulang ringkasan.")
    cycle_end = date.fromisoformat(active_cycle["end"])
    existing = db.query(SpendingBudgetTopUp).filter_by(user_id=current_user.id, request_id=payload.request_id).first()
    metrics = compute_safe_to_spend_metrics(db, current_user.id, payload.cycle_start, cycle_end, "cycle", today)
    if existing:
        if (existing.account_id, existing.cycle_start, existing.amount) != (account.id, payload.cycle_start, payload.amount):
            raise HTTPException(409, "Permintaan ini sudah digunakan. Buka kembali form untuk mengubah nominal.")
        return metrics
    if payload.amount > metrics.unbudgeted_cash:
        raise HTTPException(409, "Nominal melebihi saldo di luar anggaran. Muat ulang ringkasan untuk melihat batas terbaru.")
    db.add(SpendingBudgetTopUp(
        user_id=current_user.id, account_id=account.id, cycle_start=payload.cycle_start,
        amount=payload.amount, request_id=payload.request_id,
    ))
    db.flush()
    metrics = compute_safe_to_spend_metrics(db, current_user.id, payload.cycle_start, cycle_end, "cycle", today)
    db.commit()
    return metrics


@router.get("/periods")
def get_available_periods(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    now_wib = datetime.now(WIB)
    today_wib = now_wib.date()
    cycles = list_available_cycles(db, current_user.id, today_wib)

    this_week_start = today_wib - timedelta(days=today_wib.weekday())
    this_week_end = this_week_start + timedelta(days=6)
    last_week_start = this_week_start - timedelta(days=7)
    last_week_end = last_week_start + timedelta(days=6)

    weeks = [
        {
            "id": f"week_{this_week_start}",
            "type": "week",
            "start": str(this_week_start),
            "end": str(this_week_end),
            "label": period_label("Minggu ini", this_week_start, this_week_end),
            "is_current": True
        },
        {
            "id": f"week_{last_week_start}",
            "type": "week",
            "start": str(last_week_start),
            "end": str(last_week_end),
            "label": period_label("Minggu lalu", last_week_start, last_week_end),
            "is_current": False
        }
    ]

    # Bulan (bulan ini & 5 bulan ke belakang)
    months = []
    curr_yr = now_wib.year
    curr_mo = now_wib.month
    for i in range(6):
        target_mo = curr_mo - i
        target_yr = curr_yr
        while target_mo <= 0:
            target_mo += 12
            target_yr -= 1
        m_start = date(target_yr, target_mo, 1)
        next_m = date(target_yr + 1, 1, 1) if target_mo == 12 else date(target_yr, target_mo + 1, 1)
        m_end = next_m - timedelta(days=1)
        is_cur = (target_yr == curr_yr and target_mo == curr_mo)
        months.append({
            "id": f"month_{target_yr:04d}_{target_mo:02d}",
            "type": "month",
            "month": f"{target_yr:04d}-{target_mo:02d}",
            "start": str(m_start),
            "end": str(m_end),
            "label": f"{ID_MONTHS[m_start.month - 1]} {m_start.year}{' · bulan ini' if is_cur else ''}",
            "is_current": is_cur
        })

    return {
        "cycles": cycles,
        "weeks": weeks,
        "months": months
    }

@router.get("/budget-suggestion")
def budget_suggestion(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Proposes a per-cycle spending budget from recent closed cycles, or nothing when the plan already fits."""
    from app.services.budget_suggestion import MAX_CYCLES, ClosedCycle, suggest_budget
    today = datetime.now(WIB).date()
    cycles, current = [], 0
    for period in list_available_cycles(db, current_user.id, today)[:MAX_CYCLES + 3]:
        start, end = date.fromisoformat(period["start"]), date.fromisoformat(period["end"])
        info = compute_safe_to_spend_metrics(db, current_user.id, start, end, "cycle", today)
        if start <= today <= end:
            current = info.pocket_budget
        elif end < today:
            cycles.append(ClosedCycle(start, end, info.pocket_budget, info.pocket_spent))
    result = suggest_budget(cycles, current)
    return {"suggestion": result.__dict__ if result else None}


@router.get("/outlook")
def cash_outlook(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Accounts that may run short before the next payday, and what the spending account can set aside."""
    from app.api.v1.endpoints.subscriptions import get_subscriptions
    from app.services.cash_outlook import Bill, account_outlook, leftover_to_save
    from app.services.internal_loans import get_account_balance
    today = datetime.now(WIB).date()
    current = next((period for period in list_available_cycles(db, current_user.id, today)
                    if period["start"] <= str(today) <= period["end"]), None)
    if not current:
        return {"payday": None, "accounts": [], "save": None}
    start, end = date.fromisoformat(current["start"]), date.fromisoformat(current["end"])
    info = compute_safe_to_spend_metrics(db, current_user.id, start, end, "cycle", today)
    bills: dict[str, list[Bill]] = {}
    for item in get_subscriptions(current_user=current_user, db=db).items:
        if item.is_active and not item.is_paid and item.next_billing_date:
            bills.setdefault(item.account, []).append(Bill(item.name, item.amount, date.fromisoformat(item.next_billing_date)))
    spending = info.pocket_account
    names = set(bills) | ({spending} if spending else set())
    minimums = dict(db.query(Account.name, Account.minimum_balance).filter(Account.user_id == current_user.id).all())
    outlooks, spending_outlook = [], None
    for name in sorted(names):
        expected = max(0, (info.projected_spent or info.pocket_spent) - info.pocket_spent) if name == spending else 0
        high = max(0, (info.projected_high or info.pocket_spent) - info.pocket_spent) if name == spending else 0
        outlook = account_outlook(name, get_account_balance(db, current_user.id, name), today, end, expected, high, bills.get(name, []),
                                  minimums.get(name, 0))
        if name == spending:
            spending_outlook = outlook
        outlooks.append(outlook)
    save = leftover_to_save(info.pocket_budget, info.projected_high or info.pocket_spent, info.days_remaining, spending_outlook)
    return {
        "payday": str(end + timedelta(days=1)),
        "accounts": [{
            **{key: value for key, value in item.__dict__.items() if key != "bills"},
            "short_on": str(item.short_on) if item.short_on else None,
            "bills": [{"name": bill.name, "amount": bill.amount, "due": str(bill.due)} for bill in item.bills],
        } for item in outlooks],
        "save": {"account": spending, "amount": save, "cycle_start": str(start)} if save else None,
    }


@router.get("/summary", response_model=MonthlySummary)
def get_monthly_summary(
    month: Optional[str] = Query(None, description="Format YYYY-MM"),
    period_type: Optional[str] = Query("cycle", description="cycle | week | month | custom"),
    start: Optional[str] = Query(None, description="Format YYYY-MM-DD"),
    end: Optional[str] = Query(None, description="Format YYYY-MM-DD"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    now_wib = datetime.now(WIB)
    today_wib = now_wib.date()

    # Cari daftar seluruh gajian milik user yang ada di database untuk referensi siklus
    paychecks = db.query(Transaction).filter(
        Transaction.user_id == current_user.id,
        Transaction.type == "income",
        Transaction.date <= today_wib,
        ~legacy_cycle_covers(db, current_user.id),
        Transaction.category.in_(["Gajian", "Gaji", "Pemasukan", "Uang Saku Ortu", "Income"]) | Transaction.description.ilike("%gajian%") | Transaction.description.ilike("%pemasukan%")
    ).order_by(desc(Transaction.date), desc(Transaction.id)).all()

    if paychecks:
        latest_cycle_start = paychecks[0].date
    else:
        latest_cycle_start = today_wib

    # Tentukan start_date & end_date berdasarkan period_type
    label_text = ""
    if period_type == "custom" and start and end:
        try:
            start_date = datetime.strptime(start, "%Y-%m-%d").date()
            end_date = datetime.strptime(end, "%Y-%m-%d").date()
            label_text = period_label("Kustom", start_date, end_date)
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid start/end date format, use YYYY-MM-DD")
    elif period_type == "week":
        this_week_start = today_wib - timedelta(days=today_wib.weekday())
        try:
            start_date = date.fromisoformat(start) if start else this_week_start
            end_date = start_date + timedelta(days=6)
        except (ValueError, OverflowError):
            raise HTTPException(status_code=400, detail="Tanggal awal minggu tidak valid.")
        week_label = "Minggu"
        if start_date == this_week_start:
            week_label = "Minggu ini"
        elif start_date == this_week_start - timedelta(days=7):
            week_label = "Minggu lalu"
        label_text = period_label(week_label, start_date, end_date)
    elif period_type == "month":
        if month:
            try:
                yr, mo = map(int, month.split("-"))
            except Exception:
                raise HTTPException(status_code=400, detail="Invalid month format, use YYYY-MM")
        else:
            yr = now_wib.year
            mo = now_wib.month
        start_date = date(yr, mo, 1)
        next_month = date(yr + 1, 1, 1) if mo == 12 else date(yr, mo + 1, 1)
        end_date = next_month - timedelta(days=1)
        label_text = f"{ID_MONTHS[start_date.month - 1]} {start_date.year}"
    else:
        # Default: Siklus gajian dinamis (sesuai PaycheckConfig)
        period_type = "cycle"
        if start:
            try:
                start_date = datetime.strptime(start, "%Y-%m-%d").date()
            except Exception:
                start_date = latest_cycle_start
        else:
            start_date = latest_cycle_start

        cfg = db.query(PaycheckConfig).filter(PaycheckConfig.user_id == current_user.id).first()
        cycle_days = cfg.cycle_days if cfg and cfg.cycle_days > 0 else 14
        cycle_type = cfg.cycle_type if cfg and cfg.cycle_type else "biweekly"
        anchor_start = cfg.cycle_start_date if cfg and cfg.cycle_start_date else None
        paycheck_day = cfg.paycheck_day if cfg and cfg.paycheck_day else (anchor_start.day if anchor_start else 25)

        if cycle_type == "monthly_date":
            cur_start, cur_end = get_monthly_date_bounds(today_wib, paycheck_day)
            latest_cycle_start = cur_start
        elif paychecks:
            latest_cycle_start = paychecks[0].date
        elif anchor_start:
            latest_cycle_start = anchor_start
        else:
            latest_cycle_start = today_wib

        cycle_ends = recorded_cycle_ends(db, current_user.id)
        latest_recorded_start = max((day for day in cycle_ends if day <= today_wib), default=None)
        if latest_recorded_start and latest_recorded_start >= latest_cycle_start:
            latest_cycle_start = latest_recorded_start
        elif latest_recorded_start and not paychecks:
            latest_cycle_start = latest_recorded_start

        if start:
            try:
                start_date = datetime.strptime(start, "%Y-%m-%d").date()
            except Exception:
                start_date = latest_cycle_start
        else:
            start_date = latest_cycle_start

        if not end and start_date in cycle_ends:
            end_date = cycle_ends[start_date]
        elif end:
            try:
                end_date = datetime.strptime(end, "%Y-%m-%d").date()
            except Exception:
                if cycle_type == "monthly_date":
                    _, end_date = get_monthly_date_bounds(start_date, paycheck_day)
                else:
                    end_date = start_date + timedelta(days=cycle_days - 1)
        else:
            if cycle_type == "monthly_date":
                _, end_date = get_monthly_date_bounds(start_date, paycheck_day)
            else:
                end_date = start_date + timedelta(days=cycle_days - 1)

        if start_date in cycle_ends:
            label_prefix = f"Siklus {(end_date - start_date).days + 1} hari"
        else:
            if cycle_type == "monthly_date":
                cycle_days = (end_date - start_date).days + 1
            label_prefix = cycle_label_prefix(cycle_type, cycle_days, paycheck_day)

        label_text = period_label(label_prefix, start_date, end_date)

    query_end_date = end_date + timedelta(days=1)

    # Period totals. Opening balances are reported apart from earned income.
    income_sum, opening_sum, expense_sum = db.query(
        func.coalesce(func.sum(case((is_earned_income(), Transaction.amount), else_=0)), 0),
        func.coalesce(func.sum(case((is_opening_balance(), Transaction.amount), else_=0)), 0),
        func.coalesce(func.sum(case((Transaction.type == "expense", Transaction.amount), else_=0)), 0),
    ).filter(
        Transaction.user_id == current_user.id,
        Transaction.date >= start_date,
        Transaction.date < query_end_date
    ).one()
    income_total = int(income_sum)
    opening_balance_total = int(opening_sum)
    expense_total = int(expense_sum)

    net_total = income_total - expense_total
    savings_rate = round((net_total / income_total * 100), 1) if income_total > 0 else 0.0

    # Keep expense categories compatible with existing charts; report income separately.
    cat_rows = db.query(
        Transaction.category,
        Transaction.type,
        func.sum(Transaction.amount).label("total"),
        func.count(Transaction.id).label("count")
    ).filter(
        Transaction.user_id == current_user.id,
        Transaction.date >= start_date,
        Transaction.date < query_end_date,
        Transaction.type.in_(["expense", "income"]),
        ~is_opening_balance(),
    ).group_by(Transaction.category, Transaction.type).order_by(func.sum(Transaction.amount).desc()).all()

    # Lets the report narrow category spending to one account without another request.
    expense_by_account = [
        AccountCategorySpend(account=row.account, category=row.category, total=int(row.total), count=row.count)
        for row in db.query(
            Transaction.account, Transaction.category,
            func.sum(Transaction.amount).label("total"), func.count(Transaction.id).label("count"),
        ).filter(
            Transaction.user_id == current_user.id,
            Transaction.date >= start_date,
            Transaction.date < query_end_date,
            Transaction.type == "expense",
            ~is_opening_balance(),
        ).group_by(Transaction.account, Transaction.category).all()
    ]

    categories = []
    income_categories = []
    for c in cat_rows:
        tot = int(c.total)
        denominator = income_total if c.type == "income" else expense_total
        pct = round((tot / denominator * 100), 1) if denominator > 0 else 0.0
        group = income_categories if c.type == "income" else categories
        group.append(CategorySummary(
            category=c.category,
            total=tot,
            count=c.count,
            percentage=pct
        ))

    # All-time account balances (selalu all-time agar saldo rekening akurat)
    acc_rows = db.query(
        Transaction.account,
        func.sum(
            case(
                (Transaction.type.in_(POSITIVE_TYPES), Transaction.amount),
                (Transaction.type.in_(NEGATIVE_TYPES), -Transaction.amount),
                else_=0
            )
        ).label("balance")
    ).filter(Transaction.user_id == current_user.id).group_by(Transaction.account).order_by(
        func.sum(
            case(
                (Transaction.type.in_(POSITIVE_TYPES), Transaction.amount),
                (Transaction.type.in_(NEGATIVE_TYPES), -Transaction.amount),
                else_=0
            )
        ).desc()
    ).all()

    # Expense per account dalam periode
    acc_expense_rows = db.query(
        Transaction.account,
        func.coalesce(func.sum(Transaction.amount), 0).label("spent")
    ).filter(
        Transaction.user_id == current_user.id,
        Transaction.type == "expense",
        Transaction.date >= start_date,
        Transaction.date < query_end_date
    ).group_by(Transaction.account).all()
    expense_by_acc = {r.account: int(r.spent) for r in acc_expense_rows}

    accounts = [
        AccountBalance(
            account=a.account,
            balance=int(a.balance or 0),
            expense=expense_by_acc.get(a.account, 0)
        )
        for a in acc_rows
    ]
    total_balance = sum(a.balance for a in accounts)

    # Daily trend dalam periode
    trend_rows = db.query(
        Transaction.date,
        func.sum(case((is_earned_income(), Transaction.amount), else_=0)).label("income"),
        func.sum(case((Transaction.type == "expense", Transaction.amount), else_=0)).label("expense")
    ).filter(
        Transaction.user_id == current_user.id,
        Transaction.date >= start_date,
        Transaction.date < query_end_date
    ).group_by(Transaction.date).order_by(Transaction.date.asc()).all()

    daily_trend = [
        DailyTrendItem(
            date=str(t.date),
            income=int(t.income or 0),
            expense=int(t.expense or 0)
        ) for t in trend_rows
    ]

    # Safe to spend calculation via dedicated analytics service
    safe_info = compute_safe_to_spend_metrics(
        db=db,
        user_id=current_user.id,
        start_date=start_date,
        end_date=end_date,
        period_type=period_type,
        today_wib=today_wib,
    )

    from app.services.internal_loans import get_total_active_loan_amount
    total_active_loan_amt = get_total_active_loan_amount(db, current_user.id)

    return MonthlySummary(
        period_type=period_type,
        period_label=label_text,
        start_date=str(start_date),
        end_date=str(end_date),
        month=f"{start_date.year:04d}-{start_date.month:02d}",
        year=start_date.year,
        month_num=start_date.month,
        income=income_total,
        opening_balance=opening_balance_total,
        expense=expense_total,
        net=net_total,
        savings_rate=savings_rate,
        categories=categories,
        income_categories=income_categories,
        expense_by_account=expense_by_account,
        accounts=accounts,
        total_balance=total_balance,
        daily_trend=daily_trend,
        safe_to_spend=safe_info,
        total_active_loan_amount=total_active_loan_amt,
        salary_distribution=salary_distribution(db, current_user.id, start_date, min(end_date, today_wib)),
    )

@router.post("/sync-sheets")
def sync_sheets_endpoint(
    cycle_start: Optional[str] = Query(None, description="Format YYYY-MM-DD"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    from google.auth.exceptions import GoogleAuthError
    from gspread.exceptions import APIError, SpreadsheetNotFound

    from app.services.sheets_sync import sync_cycle_snapshot
    start_d = None
    if cycle_start:
        try:
            start_d = datetime.strptime(cycle_start, "%Y-%m-%d").date()
        except ValueError:
            raise HTTPException(status_code=400, detail="Format tanggal siklus harus YYYY-MM-DD.")
    try:
        return sync_cycle_snapshot(db, user_id=current_user.id, cycle_start_date=start_d)
    except SpreadsheetNotFound as exc:
        raise HTTPException(404, "Spreadsheet tidak bisa dibuka. Periksa tautannya dan bagikan akses Editor ke akun layanan Tillfold yang tampil di Pengaturan.") from exc
    except (APIError, PermissionError) as exc:
        provider_error = exc.__cause__ if isinstance(exc, PermissionError) else exc
        if isinstance(provider_error, APIError):
            details = provider_error.error.get("details", [])
            if any(isinstance(item, dict) and item.get("reason") == "SERVICE_DISABLED" for item in details):
                logger.warning("Google API disabled for Sheets sync")
                raise HTTPException(503, "Google Sheets API belum aktif di konfigurasi server Tillfold.") from exc
            if provider_error.response.status_code == 429:
                raise HTTPException(429, "Google Sheets sedang membatasi permintaan. Coba lagi sebentar.") from exc
        if isinstance(exc, PermissionError) or exc.response.status_code == 403:
            raise HTTPException(403, "Google menolak akses. Berikan akses Editor pada spreadsheet ke akun layanan Tillfold yang tampil di Pengaturan.") from exc
        if exc.response.status_code == 404:
            raise HTTPException(404, "Spreadsheet tidak bisa dibuka. Periksa tautannya dan bagikan akses Editor ke akun layanan Tillfold yang tampil di Pengaturan.") from exc
        logger.warning("Sheets sync rejected by Google (HTTP %s)", exc.response.status_code)
        raise HTTPException(502, "Google Sheets menolak sinkronisasi. Coba lagi.") from exc
    except (FileNotFoundError, GoogleAuthError) as exc:
        logger.warning("Sheets sync could not authenticate (%s)", type(exc).__name__)
        raise HTTPException(503, "Koneksi Google Sheets di server Tillfold belum siap. Coba lagi nanti.") from exc
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc
    except Exception as exc:
        logger.exception("Unexpected error during Google Sheets sync")
        raise HTTPException(500, "Sinkronisasi Google Sheets gagal. Coba lagi.") from exc

