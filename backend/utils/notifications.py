from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
import models
from utils.dates import month_bounds
from datetime import datetime, timezone
from utils.money import money_float, sum_money


def check_budget_alerts(db: Session, user_id, month, category_id=None):
    """Budget 80% ya 100% cross hua to ek hi notification banata hai (duplicate nahi)."""
    budget = db.query(models.Budget).filter(
        models.Budget.user_id == user_id,
        models.Budget.month == month,
        models.Budget.category_id == category_id
    ).first()

    if budget is None:
        return None

    limit = float(str(budget.monthly_limit))

    if not limit:
        return None

    start, end = month_bounds(month)

    spent_values = db.query(models.Transaction.amount).filter(
        models.Transaction.user_id == user_id,
        models.Transaction.type == "expense",
        *([models.Transaction.category_id == category_id] if category_id is not None else []),
        models.Transaction.date >= start,
        models.Transaction.date < end
    ).all()

    total_spent = money_float(sum_money(value for (value,) in spent_values))
    category_name = None
    if category_id is not None:
        category = db.query(models.Category).filter(models.Category.id == category_id).first()
        category_name = category.name if category else None
    subject = f"{category_name} budget" if category_name else "Budget"

    if total_spent >= limit:
        code = "budget_100"
        title = "Budget limit exceeded"
        message = f"{subject} limit exceeded for {month}: spent {total_spent:,.2f} of {limit:,.2f}."
    elif total_spent >= 0.8 * limit:
        code = "budget_80"
        title = "Budget reaching limit"
        message = f"{subject} for {month} is 80% used: spent {total_spent:,.2f} of {limit:,.2f}."
    else:
        return None

    existing = db.query(models.Notification).filter(
        models.Notification.user_id == user_id,
        models.Notification.code == (f"{code}:{category_id}" if category_id else code),
        models.Notification.month == month
    ).first()

    if existing is not None:
        return existing

    notification = models.Notification(
        code=f"{code}:{category_id}" if category_id else code,
        title=title,
        message=message,
        type="budget",
        month=month,
        user_id=user_id
    )

    db.add(notification)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        return db.query(models.Notification).filter(
            models.Notification.user_id == user_id,
            models.Notification.code == (f"{code}:{category_id}" if category_id else code),
            models.Notification.month == month,
        ).first()
    db.refresh(notification)

    return notification
