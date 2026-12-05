from datetime import datetime
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
import models, schemas
from utils.jwt import get_current_user, get_db
from utils.money import sum_money

router = APIRouter(prefix="/accounts", tags=["Accounts"])

ACCOUNT_TYPES = ["cash", "bank", "credit_card", "wallet", "other"]


def account_sum(db: Session, account_id, tx_type):
    values = db.query(models.Transaction.amount).filter(
        models.Transaction.account_id == account_id,
        models.Transaction.type == tx_type
    ).all()

    return float(sum_money(value for (value,) in values))


def build_account(db: Session, account):
    balance = sum_money([
        account.opening_balance,
        account_sum(db, account.id, "income"),
        -account_sum(db, account.id, "expense"),
        account_sum(db, account.id, "transfer_in"),
        -account_sum(db, account.id, "transfer_out"),
    ])

    return {
        "id": account.id,
        "name": account.name,
        "type": account.type,
        "opening_balance": float(str(account.opening_balance)),
        "is_active": bool(account.is_active),
        "balance": float(balance)
    }


def get_owned_account(db: Session, account_id, user_id, lock=False):
    query = db.query(models.Account).filter(
        models.Account.id == account_id,
        models.Account.user_id == user_id
    )
    if lock:
        query = query.with_for_update()
    account = query.first()

    if not account:
        raise HTTPException(status_code=404, detail="Account not found.")

    return account


@router.post("/", response_model=schemas.AccountResponse, status_code=status.HTTP_201_CREATED)
def create_account(
    account_data: schemas.AccountCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    if account_data.type not in ACCOUNT_TYPES:
        raise HTTPException(status_code=400, detail="Account type must be cash, bank, credit card, wallet, or other.")
    if account_data.opening_balance < 0 and account_data.type != "credit_card":
        raise HTTPException(status_code=400, detail="Opening balance cannot be negative for this account type")

    new_account = models.Account(
        name=account_data.name,
        type=account_data.type,
        opening_balance=account_data.opening_balance,
        user_id=current_user.id
    )

    db.add(new_account)
    db.commit()
    db.refresh(new_account)

    return build_account(db, new_account)


@router.get("/", response_model=List[schemas.AccountResponse])
def get_accounts(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    accounts = db.query(models.Account).filter(
        models.Account.user_id == current_user.id
    ).order_by(models.Account.name.asc()).all()

    return [build_account(db, account) for account in accounts]


@router.get("/{account_id}", response_model=schemas.AccountResponse)
def get_account(
    account_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    return build_account(db, get_owned_account(db, account_id, current_user.id))


@router.put("/{account_id}", response_model=schemas.AccountResponse)
def update_account(
    account_id: int,
    updated_data: schemas.AccountUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    account = get_owned_account(db, account_id, current_user.id)

    changes = updated_data.model_dump(exclude_unset=True)

    if "type" in changes and changes["type"] not in ACCOUNT_TYPES:
        raise HTTPException(status_code=400, detail="Account type must be cash, bank, credit card, wallet, or other.")

    effective_type = changes.get("type", account.type)
    effective_opening = changes.get("opening_balance", account.opening_balance)
    projected_balance = build_account(db, account)["balance"] + float(effective_opening) - float(account.opening_balance)
    if effective_type != "credit_card" and (float(effective_opening) < 0 or projected_balance < 0):
        raise HTTPException(status_code=400, detail=f"This account cannot have a negative balance (Available: {max(projected_balance, 0):,.2f})")

    for field, value in changes.items():
        setattr(account, field, value)

    db.commit()
    db.refresh(account)

    return build_account(db, account)


@router.delete("/{account_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(
    account_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    account = get_owned_account(db, account_id, current_user.id)

    used = db.query(models.Transaction).filter(
        models.Transaction.account_id == account.id
    ).count()

    if used:
        raise HTTPException(
            status_code=409,
            detail=f"This account has {used} transactions. Remove or reassign them before deleting the account."
        )

    recurring_rules = db.query(models.RecurringRule).filter(
        models.RecurringRule.account_id == account.id
    ).count()
    if recurring_rules:
        raise HTTPException(
            status_code=409,
            detail=f"This account is assigned to {recurring_rules} recurring rules. Edit or delete those rules first.",
        )

    db.delete(account)
    db.commit()

    return None


@router.post("/{account_id}/transfer", status_code=status.HTTP_201_CREATED)
def transfer_money(
    account_id: int,
    transfer_data: schemas.TransferCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    source = get_owned_account(db, account_id, current_user.id, lock=True)

    if transfer_data.to_account_id == account_id:
        raise HTTPException(status_code=400, detail="Cannot transfer to the same account.")

    target = get_owned_account(db, transfer_data.to_account_id, current_user.id)

    if transfer_data.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be greater than 0.")

    available = build_account(db, source)["balance"]
    if source.type != "credit_card" and transfer_data.amount > available:
        raise HTTPException(status_code=400, detail=f"Insufficient balance in {source.name} (Available: {available:,.2f})")

    moved_on = transfer_data.date or datetime.now()
    description = transfer_data.description or f"{source.name} -> {target.name}"

    db.add(models.Transaction(
        amount=transfer_data.amount,
        type="transfer_out",
        description=description,
        date=moved_on,
        user_id=current_user.id,
        account_id=source.id
    ))

    db.add(models.Transaction(
        amount=transfer_data.amount,
        type="transfer_in",
        description=description,
        date=moved_on,
        user_id=current_user.id,
        account_id=target.id
    ))

    db.commit()

    return {
        "message": "Transfer completed.",
        "from_account": source.name,
        "to_account": target.name,
        "amount": transfer_data.amount,
        "date": moved_on
    }
