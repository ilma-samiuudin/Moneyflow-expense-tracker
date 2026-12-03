from datetime import datetime
from typing import cast
from sqlalchemy.orm import Session
import models
from utils.dates import next_occurrence


def generate_due_transactions(db: Session, user_id=None, include_unpaid_bills=False):
    """Jitne recurring rules ki date nikal chuki hai, unki transactions bana deta hai."""
    now = datetime.now()

    query = db.query(models.RecurringRule).filter(models.RecurringRule.is_active.is_(True))
    if user_id is not None:
        query = query.filter(models.RecurringRule.user_id == user_id)

    created = 0
    changed = False

    for rule in query.all():
        next_date = cast(datetime, rule.next_run_date)

        while next_date is not None and next_date <= now:
            if rule.kind in ("bill", "subscription"):
                if rule.is_paid:
                    setattr(rule, "is_paid", False)
                    next_date = next_occurrence(next_date, cast(str, rule.frequency))
                    setattr(rule, "next_run_date", next_date)
                    changed = True
                    break
                if not include_unpaid_bills:
                    break

            db.add(models.Transaction(
                amount=rule.amount,
                type=rule.type,
                description=rule.description,
                date=next_date,
                category_id=rule.category_id,
                user_id=rule.user_id
            ))

            next_date = next_occurrence(next_date, cast(str, rule.frequency))
            setattr(rule, "next_run_date", next_date)
            created += 1
            changed = True

            if created >= 200:
                break

    if changed:
        db.commit()

    return created
