from datetime import datetime
from typing import cast
from sqlalchemy.orm import Session
import models
from routers.accounts import build_account
from utils.dates import next_occurrence


def notify_insufficient_balance(db: Session, rule: models.RecurringRule, run_date: datetime, available: float) -> str:
    code = f"insufficient_balance:{rule.id}:{run_date.date().isoformat()}"
    existing = db.query(models.Notification.id).filter(
        models.Notification.user_id == rule.user_id,
        models.Notification.code == code,
    ).first()
    if existing:
        return code

    account = db.query(models.Account).filter(models.Account.id == rule.account_id).first()
    name = rule.description or "Recurring payment"
    account_name = account.name if account else "selected account"
    db.add(models.Notification(
        code=code,
        title="Recurring payment skipped",
        message=(
            f"{name} for Rs {float(rule.amount):,.2f} was skipped on "
            f"{run_date.date().isoformat()}: {account_name} has only "
            f"Rs {available:,.2f} available. Retry after adding funds or mark it paid."
        ),
        type="balance",
        month=run_date.strftime("%Y-%m"),
        user_id=rule.user_id,
    ))
    return code


def notify_missing_account(db: Session, rule: models.RecurringRule, run_date: datetime) -> None:
    code = f"missing_account:{rule.id}:{run_date.date().isoformat()}"
    existing = db.query(models.Notification.id).filter(
        models.Notification.user_id == rule.user_id,
        models.Notification.code == code,
    ).first()
    if existing:
        return

    name = rule.description or "Recurring payment"
    db.add(models.Notification(
        code=code,
        title="Recurring payment skipped",
        message=f"{name} was not paid because no active account is selected. Edit this rule and choose an active account.",
        type="balance",
        month=run_date.strftime("%Y-%m"),
        user_id=rule.user_id,
    ))


def generate_due_transactions(db: Session, user_id=None, include_unpaid_bills=False):
    """Jitne recurring rules ki date nikal chuki hai, unki transactions bana deta hai."""
    now = datetime.now()

    query = db.query(models.RecurringRule).filter(
        models.RecurringRule.is_active.is_(True)
    ).with_for_update()
    if user_id is not None:
        query = query.filter(models.RecurringRule.user_id == user_id)

    created = 0
    skipped = 0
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

            if rule.type == "expense":
                if rule.account_id is None:
                    notify_missing_account(db, rule, next_date)
                    skipped += 1
                    changed = True
                    break

                account = db.query(models.Account).filter(
                    models.Account.id == rule.account_id,
                    models.Account.user_id == rule.user_id,
                ).with_for_update().first()
                if account is None:
                    notify_missing_account(db, rule, next_date)
                    skipped += 1
                    changed = True
                    break
                if not account.is_active:
                    notify_missing_account(db, rule, next_date)
                    skipped += 1
                    changed = True
                    break
                if account.type != "credit_card":
                    available = build_account(db, account)["balance"]
                    if float(rule.amount) > available:
                        notify_insufficient_balance(db, rule, next_date, available)
                        skipped += 1
                        changed = True
                        if rule.kind in ("bill", "subscription"):
                            break
                        next_date = next_occurrence(next_date, cast(str, rule.frequency))
                        setattr(rule, "next_run_date", next_date)
                        if created + skipped >= 200:
                            break
                        continue

                missing_account_code = (
                    f"missing_account:{rule.id}:{next_date.date().isoformat()}"
                )
                missing_account_notification = db.query(models.Notification).filter(
                    models.Notification.user_id == rule.user_id,
                    models.Notification.code == missing_account_code,
                    models.Notification.is_read.is_(False),
                ).first()
                if missing_account_notification:
                    missing_account_notification.is_read = True

            db.add(models.Transaction(
                amount=rule.amount,
                type=rule.type,
                description=rule.description,
                date=next_date,
                category_id=rule.category_id,
                account_id=rule.account_id,
                user_id=rule.user_id
            ))
            db.flush()

            next_date = next_occurrence(next_date, cast(str, rule.frequency))
            setattr(rule, "next_run_date", next_date)
            created += 1
            changed = True

            if created + skipped >= 200:
                break

    if changed:
        db.commit()

    return {"created": created, "skipped": skipped}
