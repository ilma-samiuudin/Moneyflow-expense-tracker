from datetime import datetime
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
import models, schemas
from utils.jwt import get_current_user, get_db
from utils.recurring import generate_due_transactions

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

    new_rule = models.RecurringRule(
        amount=recurring_data.amount,
        type="income" if kind == "income" else "expense",
        kind=kind,
        description=recurring_data.description,
        frequency=recurring_data.frequency,
        next_run_date=recurring_data.start_date or datetime.now(),
        category_id=recurring_data.category_id,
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

    created = generate_due_transactions(
        db,
        user_id=current_user.id,
        include_unpaid_bills=True,
    )

    return {"created_transactions": created}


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
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    rule = db.query(models.RecurringRule).filter(
        models.RecurringRule.id == rule_id,
        models.RecurringRule.user_id == current_user.id,
    ).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Recurring rule not found.")
    if rule.kind not in ("bill", "subscription"):
        raise HTTPException(status_code=400, detail="Only bills and subscriptions can be marked paid")
    if not rule.is_paid:
        db.add(models.Transaction(
            amount=rule.amount,
            type="expense",
            description=rule.description,
            date=datetime.now(),
            category_id=rule.category_id,
            user_id=current_user.id,
        ))
        rule.is_paid = True
        reminders = db.query(models.Notification).filter(
            models.Notification.user_id == current_user.id,
            models.Notification.code.like(f"bill_due:{rule.id}:%"),
            models.Notification.is_read.is_(False),
        ).all()
        for reminder in reminders:
            reminder.is_read = True
        db.commit()
        db.refresh(rule)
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
