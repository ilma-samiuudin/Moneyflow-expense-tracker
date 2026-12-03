from datetime import datetime, timedelta

import models
from sqlalchemy.orm import Session


REMINDER_DAYS = 3


def create_bill_reminders(db: Session, user_id=None):
    """Create one in-app reminder for each active expense due within three days."""
    now = datetime.now()
    cutoff = now + timedelta(days=REMINDER_DAYS)
    query = db.query(models.RecurringRule).filter(
        models.RecurringRule.is_active.is_(True),
        models.RecurringRule.type == "expense",
        models.RecurringRule.kind.in_(("bill", "subscription")),
        models.RecurringRule.is_paid.is_(False),
        models.RecurringRule.next_run_date >= now,
        models.RecurringRule.next_run_date <= cutoff,
    )
    if user_id is not None:
        query = query.filter(models.RecurringRule.user_id == user_id)

    created = 0
    for rule in query.all():
        due = rule.next_run_date
        due_date = due.strftime("%Y-%m-%d")
        month = due.strftime("%Y-%m")
        code = f"bill_due:{rule.id}:{due_date}"
        existing = db.query(models.Notification.id).filter(
            models.Notification.user_id == rule.user_id,
            models.Notification.code == code,
            models.Notification.month == month,
        ).first()
        if existing:
            continue

        name = rule.description or "Your bill or subscription"
        db.add(models.Notification(
            code=code,
            title=f"{name} due soon",
            message=f"{name} for Rs {float(rule.amount):,.2f} is due on {due_date}.",
            type="bill",
            month=month,
            user_id=rule.user_id,
        ))
        created += 1

    if created:
        db.commit()
    return created
