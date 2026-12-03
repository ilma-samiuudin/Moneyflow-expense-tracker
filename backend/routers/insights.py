from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session
import models, schemas
from utils.jwt import get_current_user, get_db
from utils.dates import current_month, days_in_month, is_valid_month, month_bounds, month_of, shift_month
from utils.money import money_float, percentage, sum_money

router = APIRouter(prefix="/insights", tags=["Insights"])


def validate_month(month):
    if month is not None and not is_valid_month(month):
        raise HTTPException(status_code=400, detail="Month YYYY-MM format me hona chahiye")


def month_sum(db: Session, user_id, month, tx_type):
    start, end = month_bounds(month)

    values = db.query(models.Transaction.amount).filter(
        models.Transaction.user_id == user_id,
        models.Transaction.type == tx_type,
        models.Transaction.date >= start,
        models.Transaction.date < end
    ).all()

    return float(sum_money(value for (value,) in values))


def month_totals(db: Session, user_id, month):
    income = month_sum(db, user_id, month, "income")
    expense = month_sum(db, user_id, month, "expense")

    start, end = month_bounds(month)
    count = db.query(func.count(models.Transaction.id)).filter(
        models.Transaction.user_id == user_id,
        models.Transaction.date >= start,
        models.Transaction.date < end
    ).scalar()

    return income, expense, int(count or 0)


def build_overview(db: Session, user_id, month):
    income, expense, count = month_totals(db, user_id, month)

    balance = money_float(income - expense)
    savings_rate = percentage(balance, income)

    total_days = days_in_month(month)
    this_month = month_of(datetime.now())

    if month > this_month:
        days_elapsed = 0
    elif month == this_month:
        days_elapsed = datetime.now().day
    else:
        days_elapsed = total_days

    average_daily_spend = money_float(expense / days_elapsed) if days_elapsed else 0.0
    projected_expense = money_float(expense * total_days / days_elapsed) if days_elapsed else 0.0

    previous_expense = month_sum(db, user_id, shift_month(month, -1), "expense")
    if previous_expense > 0:
        expense_change_percent = percentage(expense - previous_expense, previous_expense)
    else:
        expense_change_percent = 0.0

    start, end = month_bounds(month)
    biggest = db.query(models.Transaction).filter(
        models.Transaction.user_id == user_id,
        models.Transaction.type == "expense",
        models.Transaction.date >= start,
        models.Transaction.date < end
    ).order_by(models.Transaction.amount.desc()).first()

    biggest_amount = 0.0
    biggest_label = None

    if biggest is not None:
        biggest_amount = money_float(biggest.amount)

        category_name = ""
        category_id = biggest.category_id

        if category_id is not None:
            category = db.query(models.Category).filter(
                models.Category.id == category_id
            ).first()
            if category is not None:
                category_name = str(category.name)

        description = biggest.description
        label = str(description) if description is not None else category_name

        if label and category_name and label != category_name:
            biggest_label = f"{label} ({category_name})"
        else:
            biggest_label = label or None

    return {
        "month": month,
        "total_income": income,
        "total_expense": expense,
        "balance": balance,
        "savings_rate": savings_rate,
        "transaction_count": count,
        "average_daily_spend": average_daily_spend,
        "biggest_expense_amount": biggest_amount,
        "biggest_expense_label": biggest_label,
        "expense_change_percent": expense_change_percent,
        "projected_expense": projected_expense,
        "days_elapsed": days_elapsed,
        "days_in_month": total_days
    }


def budget_status_for(db: Session, user_id, month):
    budget = db.query(models.Budget).filter(
        models.Budget.user_id == user_id,
        models.Budget.month == month
    ).first()

    if budget is None:
        return None

    limit = money_float(budget.monthly_limit)
    spent = month_sum(db, user_id, month, "expense")
    remaining = money_float(limit - spent)

    if limit and spent >= limit:
        alert = "Alert: Apka monthly budget cross ho chuka hai"
    elif limit and spent >= 0.8 * limit:
        alert = "Warning: 80% se zyada budget khatam ho chuka hai"
    else:
        alert = "Sb control me hai, aap budget ke ander ho"

    return {
        "month": month,
        "monthly_limit": limit,
        "total_spent": spent,
        "remaining_budget": remaining,
        "alert_message": alert
    }


@router.get("/overview", response_model=schemas.InsightOverview)
def get_overview(
    month: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    validate_month(month)

    return build_overview(db, current_user.id, month or current_month())


@router.get("/trend", response_model=List[schemas.TrendPoint])
def get_trend(
    months: int = Query(6, ge=1, le=24),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    this_month = current_month()
    points = []

    for index in range(months - 1, -1, -1):
        month = shift_month(this_month, -index)
        income, expense, _ = month_totals(db, current_user.id, month)

        points.append({
            "month": month,
            "total_income": income,
            "total_expense": expense,
            "balance": money_float(income - expense)
        })

    return points


@router.get("/top-categories", response_model=List[schemas.TopCategory])
def get_top_categories(
    month: Optional[str] = Query(None),
    limit: int = Query(5, ge=1, le=20),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    validate_month(month)

    month = month or current_month()
    start, end = month_bounds(month)

    rows = db.query(
        models.Category.name,
        func.sum(models.Transaction.amount)
    ).join(
        models.Transaction, models.Transaction.category_id == models.Category.id
    ).filter(
        models.Transaction.user_id == current_user.id,
        models.Transaction.type == "expense",
        models.Transaction.date >= start,
        models.Transaction.date < end
    ).group_by(models.Category.name).order_by(
        func.sum(models.Transaction.amount).desc()
    ).limit(limit).all()

    total = month_sum(db, current_user.id, month, "expense")
    result = []

    for name, amount in rows:
        value = money_float(amount)
        result.append({
            "category_name": name,
            "total_amount": round(value, 2),
            "share_percent": percentage(value, total)
        })

    return result


@router.get("/daily", response_model=List[schemas.DailyPoint])
def get_daily(
    month: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    validate_month(month)

    month = month or current_month()
    start, end = month_bounds(month)

    transactions = db.query(models.Transaction).filter(
        models.Transaction.user_id == current_user.id,
        models.Transaction.type == "expense",
        models.Transaction.date >= start,
        models.Transaction.date < end
    ).all()

    totals = {}
    for transaction in transactions:
        day = transaction.date.day
        totals.setdefault(day, []).append(transaction.amount)

    return [
        {"day": day, "total_amount": float(sum_money(totals.get(day, [])))}
        for day in range(1, days_in_month(month) + 1)
    ]


@router.get("/forecast", response_model=schemas.ForecastResponse)
def get_forecast(
    month: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    validate_month(month)

    month = month or current_month()
    _, expense, _ = month_totals(db, current_user.id, month)

    total_days = days_in_month(month)
    this_month = month_of(datetime.now())

    if month > this_month:
        days_elapsed = 1
    elif month == this_month:
        days_elapsed = datetime.now().day
    else:
        days_elapsed = total_days

    days_elapsed = max(days_elapsed, 1)

    average_daily = money_float(expense / days_elapsed)
    projected = money_float(expense * total_days / days_elapsed)
    remaining_days = max(total_days - days_elapsed, 0)

    status = budget_status_for(db, current_user.id, month)
    limit = status["monthly_limit"] if status is not None else None

    return {
        "month": month,
        "spent_so_far": expense,
        "average_daily_spend": average_daily,
        "projected_expense": projected,
        "remaining_days": remaining_days,
        "budget_limit": limit,
        "projected_over_budget": bool(limit is not None and projected > limit)
    }
