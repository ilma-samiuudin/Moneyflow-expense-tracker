from datetime import datetime, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session
import models, schemas
from utils.jwt import get_current_user, get_db
from utils.dates import current_month, is_valid_month, month_bounds
from routers.insights import build_overview, budget_status_for
from routers.goals import build_goal
from routers.accounts import build_account
from utils.dates import next_occurrence
from utils.money import money_float, sum_money

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


def build_safe_to_spend(db: Session, user_id):
    """Cash left after recurring expenses and deadline-based goal savings for 30 days."""
    now = datetime.now()
    horizon = now + timedelta(days=30)
    accounts = db.query(models.Account).filter(
        models.Account.user_id == user_id,
        models.Account.is_active.is_(True),
        models.Account.type != "credit_card",
    ).all()
    available_balance = float(sum_money(build_account(db, account)["balance"] for account in accounts))

    rules = db.query(models.RecurringRule).filter(
        models.RecurringRule.user_id == user_id,
        models.RecurringRule.is_active.is_(True),
        models.RecurringRule.type == "expense",
        models.RecurringRule.is_paid.is_(False),
    ).all()
    bill_amounts = []
    bills_count = 0
    for rule in rules:
        due = rule.next_run_date
        if due.tzinfo is not None:
            due = due.replace(tzinfo=None)
        if due < now:
            due = now
        while due <= horizon and bills_count < 100:
            bill_amounts.append(rule.amount)
            bills_count += 1
            try:
                due = next_occurrence(due, rule.frequency)
            except ValueError:
                due = due.replace(year=due.year + 1, day=28)

    upcoming_bills = float(sum_money(bill_amounts))

    goals = db.query(models.Goal).filter(models.Goal.user_id == user_id).all()
    savings_reserves = []
    for goal in goals:
        if goal.deadline is None:
            continue
        deadline = goal.deadline.date()
        remaining = money_float(max(float(goal.target_amount) - float(goal.saved_amount), 0))
        if remaining <= 0:
            continue
        days_left = (deadline - now.date()).days
        reserve = remaining if days_left <= 0 else min(remaining, money_float(remaining * 30 / days_left))
        savings_reserves.append(reserve)

    planned_savings = float(sum_money(savings_reserves))
    safe_to_spend = float(sum_money([available_balance, -upcoming_bills, -planned_savings]))
    return {
        "available_balance": available_balance,
        "upcoming_bills": upcoming_bills,
        "planned_savings": planned_savings,
        "safe_to_spend": safe_to_spend,
        "bills_count": bills_count,
        "goals_count": len(savings_reserves),
        "period_days": 30,
    }


@router.get("/active-month")
def get_active_month(
    month: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Latest month with recorded transactions, so the UI can open on real data."""
    selected = month or current_month()
    if not is_valid_month(selected):
        raise HTTPException(status_code=400, detail="Month must use YYYY-MM format.")

    latest = db.query(func.max(models.Transaction.date)).filter(
        models.Transaction.user_id == current_user.id,
    ).scalar()
    active = latest.strftime("%Y-%m") if latest else current_month()

    start, end = month_bounds(selected)
    selected_has_data = db.query(models.Transaction.id).filter(
        models.Transaction.user_id == current_user.id,
        models.Transaction.date >= start,
        models.Transaction.date < end,
    ).first() is not None

    return {"month": active, "selected_month": selected, "selected_has_data": selected_has_data}


@router.get("/", response_model=schemas.DashboardResponse)
def get_dashboard(
    month: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    month = month or current_month()

    start, end = month_bounds(month)
    recent_transactions = db.query(models.Transaction).filter(
        models.Transaction.user_id == current_user.id,
        models.Transaction.date >= start,
        models.Transaction.date < end,
    ).order_by(models.Transaction.date.desc()).limit(5).all()

    goals = db.query(models.Goal).filter(
        models.Goal.user_id == current_user.id
    ).order_by(models.Goal.id.asc()).all()

    unread_notifications = db.query(models.Notification).filter(
        models.Notification.user_id == current_user.id,
        models.Notification.is_read.is_(False)
    ).count()

    return {
        "overview": build_overview(db, current_user.id, month),
        "recent_transactions": recent_transactions,
        "budget": budget_status_for(db, current_user.id, month),
        "goals": [build_goal(goal) for goal in goals],
        "unread_notifications": unread_notifications,
        "safe_to_spend": build_safe_to_spend(db, current_user.id),
    }
