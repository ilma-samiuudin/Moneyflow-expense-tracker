from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import or_
from datetime import timezone
from utils.dates import month_bounds
from utils.money import money_float, sum_money
import models, schemas
from utils.jwt import get_current_user, get_db

router = APIRouter(prefix="/notifications", tags=["Notifications"])


def serialize_notification(notification, db):
    title = notification.title
    message = notification.message
    if notification.code and notification.code.startswith(("budget_80", "budget_100")) and notification.month:
        threshold, _, category_text = notification.code.partition(":")
        category_id = int(category_text) if category_text.isdigit() else None
        budget = db.query(models.Budget).filter(
            models.Budget.user_id == notification.user_id,
            models.Budget.month == notification.month,
            models.Budget.category_id == category_id,
        ).first()
        if budget:
            start, end = month_bounds(notification.month)
            spent_query = db.query(models.Transaction.amount).filter(
                models.Transaction.user_id == notification.user_id,
                models.Transaction.type == "expense",
                models.Transaction.date >= start,
                models.Transaction.date < end,
            )
            if category_id is not None:
                spent_query = spent_query.filter(models.Transaction.category_id == category_id)
            spent = money_float(sum_money(value for (value,) in spent_query.all()))
            limit = money_float(budget.monthly_limit)
            category = db.query(models.Category).filter(models.Category.id == category_id).first() if category_id else None
            subject = f"{category.name} budget" if category else "Budget"
            if threshold == "budget_100":
                title = "Budget limit exceeded"
                message = f"{subject} limit exceeded for {notification.month}: spent {spent:,.2f} of {limit:,.2f}."
            else:
                title = "Budget reaching limit"
                message = f"{subject} for {notification.month} is 80% used: spent {spent:,.2f} of {limit:,.2f}."
    return {
        "id": notification.id,
        "code": notification.code,
        "title": title,
        "message": message,
        "type": notification.type,
        "month": notification.month,
        "is_read": notification.is_read,
        "created_at": notification.created_at.replace(tzinfo=timezone.utc)
        if notification.created_at.tzinfo is None else notification.created_at,
    }


@router.get("/", response_model=List[schemas.NotificationResponse])
def get_notifications(
    unread_only: bool = False,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    query = db.query(models.Notification).filter(
        models.Notification.user_id == current_user.id
    )

    if unread_only:
        query = query.filter(models.Notification.is_read.is_(False))

    return [serialize_notification(item, db) for item in query.order_by(models.Notification.created_at.desc()).all()]


@router.get("/unread-count")
def get_unread_count(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    count = db.query(models.Notification).filter(
        models.Notification.user_id == current_user.id,
        models.Notification.is_read.is_(False)
    ).count()

    return {"unread": count}


@router.put("/read-all")
def mark_all_read(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    notifications = db.query(models.Notification).filter(
        models.Notification.user_id == current_user.id,
        models.Notification.is_read.is_(False),
        or_(
            models.Notification.code.is_(None),
            ~models.Notification.code.like("insufficient_balance:%"),
        ),
    ).all()

    for notification in notifications:
        setattr(notification, "is_read", True)

    db.commit()

    return {"updated": len(notifications)}


@router.put("/{notification_id}/read", response_model=schemas.NotificationResponse)
def mark_read(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    notification = db.query(models.Notification).filter(
        models.Notification.id == notification_id,
        models.Notification.user_id == current_user.id
    ).first()

    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found.")
    if notification.code and notification.code.startswith("insufficient_balance:"):
        raise HTTPException(status_code=409, detail="Retry or mark this recurring payment as paid first.")

    setattr(notification, "is_read", True)
    db.commit()
    db.refresh(notification)

    return serialize_notification(notification, db)


@router.delete("/{notification_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_notification(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    notification = db.query(models.Notification).filter(
        models.Notification.id == notification_id,
        models.Notification.user_id == current_user.id
    ).first()

    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found.")

    db.delete(notification)
    db.commit()

    return None
