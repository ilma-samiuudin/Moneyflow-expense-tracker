from datetime import date, datetime, time
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
import models, schemas
from utils.jwt import get_current_user, get_db
from utils.recurring import generate_due_transactions, notify_insufficient_balance
from routers.accounts import build_account, get_owned_account

router = APIRouter(prefix="/recurring", tags=["Recurring"])

FREQUENCIES = ["daily", "weekly", "monthly", "yearly"]
KINDS = ["income", "expense", "bill", "subscription"]


def get_owned_category(db: Session, category_id, user_id):
    category = db.query(models.Category).filter(
        models.Category.id == category_id,
        models.Category.user_id == user_id
    ).first()

    if not category:
        raise HTTPException(status_code=404, detail="Category not found.")

    return category


def validate_active_account(db: Session, account_id: int | None, user_id: int) -> None:
    if account_id is None:
        raise HTTPException(status_code=400, detail="Choose an account for this recurring rule.")
    account = get_owned_account(db, account_id, user_id)
    if not account.is_active:
        raise HTTPException(status_code=400, detail="Choose an active account.")


def add_recurring_payment(
    db: Session,
    rule: models.RecurringRule,
    run_date: datetime,
    notification: models.Notification | None = None,
) -> None:
    if rule.account_id is None:
        raise HTTPException(status_code=400, detail="Choose an account before paying this recurring rule.")
    account = get_owned_account(db, rule.account_id, rule.user_id, lock=True)
    if not account.is_active:
        raise HTTPException(status_code=400, detail="Choose an active account.")
    if account.type != "credit_card":
        available = build_account(db, account)["balance"]
        if float(rule.amount) > available:
            notify_insufficient_balance(db, rule, run_date, available)
            db.commit()
            raise HTTPException(
                status_code=400,
                detail=f"Insufficient balance in {account.name} (Available: {available:,.2f})",
            )

    db.add(models.Transaction(
        amount=rule.amount,
        type="expense",
        description=rule.description,
        date=run_date,
        category_id=rule.category_id,
        account_id=rule.account_id,
        user_id=rule.user_id,
    ))
    if rule.kind in ("bill", "subscription"):
        rule.is_paid = True
    if notification is not None:
        notification.is_read = True
    db.commit()
    db.refresh(rule)


@router.post("/", response_model=schemas.RecurringResponse, status_code=status.HTTP_201_CREATED)
def create_recurring(
    recurring_data: schemas.RecurringCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    if recurring_data.frequency not in FREQUENCIES:
        raise HTTPException(status_code=400, detail="Frequency daily, weekly, monthly ya yearly honi chahiye")

    if recurring_data.type not in ("income", "expense"):
        raise HTTPException(status_code=400, detail="Type must be income or expense")

    kind = recurring_data.kind or ("income" if recurring_data.type == "income" else "expense")
    if kind not in KINDS:
        raise HTTPException(status_code=400, detail="Type income, expense, bill ya subscription hona chahiye")
    if kind == "income" and recurring_data.type != "income":
        kind = "expense"

    get_owned_category(db, recurring_data.category_id, current_user.id)
    validate_active_account(db, recurring_data.account_id, current_user.id)

    new_rule = models.RecurringRule(
        amount=recurring_data.amount,
        type="income" if kind == "income" else "expense",
        kind=kind,
        description=recurring_data.description,
        frequency=recurring_data.frequency,
        next_run_date=recurring_data.start_date or datetime.now(),
        category_id=recurring_data.category_id,
        account_id=recurring_data.account_id,
        user_id=current_user.id
    )

    db.add(new_rule)
    db.commit()
    db.refresh(new_rule)

    return new_rule


@router.get("/", response_model=List[schemas.RecurringResponse])
def get_recurring(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    rules = db.query(models.RecurringRule).filter(
        models.RecurringRule.user_id == current_user.id
    ).order_by(models.RecurringRule.next_run_date.asc()).all()

    return rules


@router.post("/run")
def run_recurring(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    result = generate_due_transactions(
        db,
        user_id=current_user.id,
        include_unpaid_bills=True,
    )

    return {
        "created_transactions": result["created"],
        "skipped_transactions": result["skipped"],
    }


@router.put("/{rule_id}", response_model=schemas.RecurringResponse)
def update_recurring(
    rule_id: int,
    updated_data: schemas.RecurringUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    rule = db.query(models.RecurringRule).filter(
        models.RecurringRule.id == rule_id,
        models.RecurringRule.user_id == current_user.id
    ).first()

    if not rule:
        raise HTTPException(status_code=404, detail="Recurring rule not found.")

    changes = updated_data.model_dump(exclude_unset=True)

    if "frequency" in changes and changes["frequency"] not in FREQUENCIES:
        raise HTTPException(status_code=400, detail="Frequency daily, weekly, monthly ya yearly honi chahiye")

    if "category_id" in changes:
        get_owned_category(db, changes["category_id"], current_user.id)
    if "account_id" in changes:
        if changes["account_id"] is None:
            raise HTTPException(status_code=400, detail="Choose an account for this recurring rule.")
        validate_active_account(db, changes["account_id"], current_user.id)

    if "kind" in changes and changes["kind"] not in KINDS:
        raise HTTPException(status_code=400, detail="Type income, expense, bill ya subscription hona chahiye")
    if changes.get("type") is not None and changes["type"] not in ("income", "expense"):
        raise HTTPException(status_code=400, detail="Type must be income or expense")
    if "kind" in changes:
        changes["type"] = "income" if changes["kind"] == "income" else "expense"
        rule.is_paid = False
    elif changes.get("type") is not None:
        changes["kind"] = "income" if changes["type"] == "income" else "expense"
        rule.is_paid = False

    if "next_run_date" in changes:
        rule.is_paid = False

    for field, value in changes.items():
        setattr(rule, field, value)

    db.commit()
    db.refresh(rule)

    return rule


@router.post("/{rule_id}/paid", response_model=schemas.RecurringResponse)
def mark_recurring_paid(
    rule_id: int,
    occurrence_date: date | None = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    rule = db.query(models.RecurringRule).filter(
        models.RecurringRule.id == rule_id,
        models.RecurringRule.user_id == current_user.id,
    ).with_for_update().first()
    if not rule:
        raise HTTPException(status_code=404, detail="Recurring rule not found.")
    if occurrence_date is not None:
        if rule.type != "expense":
            raise HTTPException(status_code=400, detail="Only expense rules can be marked paid")
        code = f"insufficient_balance:{rule.id}:{occurrence_date.isoformat()}"
        notification = db.query(models.Notification).filter(
            models.Notification.user_id == current_user.id,
            models.Notification.code == code,
            models.Notification.is_read.is_(False),
        ).first()
        if not notification:
            raise HTTPException(status_code=404, detail="Pending recurring payment not found.")
        add_recurring_payment(
            db,
            rule,
            datetime.combine(occurrence_date, time.min),
            notification,
        )
        return rule

    if rule.kind not in ("bill", "subscription"):
        raise HTTPException(status_code=400, detail="Only bills and subscriptions can be marked paid")
    if not rule.is_paid:
        add_recurring_payment(db, rule, datetime.now())
        reminders = db.query(models.Notification).filter(
            models.Notification.user_id == current_user.id,
            models.Notification.code.like(f"bill_due:{rule.id}:%"),
            models.Notification.is_read.is_(False),
        ).all()
        for reminder in reminders:
            reminder.is_read = True
        db.commit()
    return rule


@router.post("/{rule_id}/retry", response_model=schemas.RecurringResponse)
def retry_recurring_payment(
    rule_id: int,
    occurrence_date: date,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    rule = db.query(models.RecurringRule).filter(
        models.RecurringRule.id == rule_id,
        models.RecurringRule.user_id == current_user.id,
    ).with_for_update().first()
    if not rule:
        raise HTTPException(status_code=404, detail="Recurring rule not found.")

    code = f"insufficient_balance:{rule.id}:{occurrence_date.isoformat()}"
    notification = db.query(models.Notification).filter(
        models.Notification.user_id == current_user.id,
        models.Notification.code == code,
        models.Notification.is_read.is_(False),
    ).first()
    if not notification:
        raise HTTPException(status_code=404, detail="Pending recurring payment not found.")

    add_recurring_payment(
        db,
        rule,
        datetime.combine(occurrence_date, time.min),
        notification,
    )
    return rule


@router.delete("/{rule_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_recurring(
    rule_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    rule = db.query(models.RecurringRule).filter(
        models.RecurringRule.id == rule_id,
        models.RecurringRule.user_id == current_user.id
    ).first()

    if not rule:
        raise HTTPException(status_code=404, detail="Recurring rule not found.")

    db.delete(rule)
    db.commit()

    return None
