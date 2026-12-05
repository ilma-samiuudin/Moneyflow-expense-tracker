from datetime import date, datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
import models, schemas
from utils.jwt import get_current_user, get_db
from utils.dates import date_range, is_valid_month, month_bounds, month_of
from utils.notifications import check_budget_alerts
from routers.accounts import get_owned_account
from routers.accounts import build_account
from utils.money import sum_money

router = APIRouter(prefix="/transactions", tags=["Transactions"])


@router.post("/", response_model=schemas.TransactionResponse, status_code=status.HTTP_201_CREATED)
def create_transaction(
    transaction_data: schemas.TransactionCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    if transaction_data.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be greater than 0")
    if transaction_data.type not in ("income", "expense"):
        raise HTTPException(status_code=400, detail="Transaction type must be income or expense")
    if transaction_data.account_id is None:
        raise HTTPException(status_code=400, detail="Choose an account for this transaction")
    if transaction_data.category_id is not None:
        category = db.query(models.Category).filter(
            models.Category.id == transaction_data.category_id,
            models.Category.user_id == current_user.id
        ).first()

        if not category:
            raise HTTPException(status_code=404, detail="Category not found")
        if category.type != transaction_data.type:
            raise HTTPException(status_code=400, detail="Category type must match transaction type")

    if transaction_data.account_id is not None:
        account = get_owned_account(db, transaction_data.account_id, current_user.id, lock=True)
        if transaction_data.type == "expense" and account.type != "credit_card":
            available = build_account(db, account)["balance"]
            if transaction_data.amount > available:
                raise HTTPException(status_code=400, detail=f"Insufficient balance in {account.name} (Available: {available:,.2f})")

    new_transaction = models.Transaction(
        amount=transaction_data.amount,
        type=transaction_data.type,
        description=transaction_data.description,
        date=transaction_data.date or datetime.now(),
        category_id=transaction_data.category_id,
        account_id=transaction_data.account_id,
        user_id=current_user.id
    )
    db.add(new_transaction)
    db.commit()
    db.refresh(new_transaction)

    check_budget_alerts(db, current_user.id, month_of(new_transaction.date))
    if new_transaction.category_id is not None:
        check_budget_alerts(db, current_user.id, month_of(new_transaction.date), new_transaction.category_id)

    return new_transaction

 
@router.get("/", response_model=List[schemas.TransactionResponse])
def get_transaction(
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    month: Optional[str] = Query(None),
    type: Optional[str] = Query(None),
    category_id: Optional[int] = Query(None),
    account_id: Optional[int] = Query(None),
    q: Optional[str] = Query(None),
    limit: Optional[int] = Query(None, ge=1),
    offset: Optional[int] = Query(None, ge=0),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    query = db.query(models.Transaction).filter(
        models.Transaction.user_id == current_user.id
    )

    start, end = date_range(start_date, end_date)

    if month:
        if not is_valid_month(month):
            raise HTTPException(status_code=400, detail="Month YYYY-MM format me hona chahiye")

        start, end = month_bounds(month)

    if start:
        query = query.filter(models.Transaction.date >= start)

    if end:
        query = query.filter(models.Transaction.date < end)

    if type:
        query = query.filter(models.Transaction.type == type)

    if category_id:
        query = query.filter(models.Transaction.category_id == category_id)

    if account_id:
        query = query.filter(models.Transaction.account_id == account_id)

    if q:
        query = query.filter(models.Transaction.description.ilike(f"%{q}%"))

    query = query.order_by(models.Transaction.date.desc())

    if offset:
        query = query.offset(offset)

    if limit:
        query = query.limit(limit)

    return query.all()

@router.get("/summary", response_model=schemas.SummaryResponse)
def get_summary(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    transactions = db.query(models.Transaction).filter(
        models.Transaction.user_id == current_user.id  
    ).all()

    total_income = sum_money(t.amount for t in transactions if str(t.type) == "income")
    total_expense = sum_money(t.amount for t in transactions if str(t.type) == "expense")
    balance = sum_money([total_income, -total_expense])
 
    return {
        "total_income": float(total_income),
        "total_expense": float(total_expense),
        "balance": float(balance)
    }

@router.get("/category-breakdown", response_model=List[schemas.CategoryBreakdown])
def get_category_breakdown(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    categories = db.query(models.Category).filter(
        models.Category.user_id == current_user.id,
        models.Category.type  == "expense"
    ).all()

    breakdown = []
    for cat in categories:
        txs = db.query(models.Transaction).filter(
            models.Transaction.user_id == current_user.id,
            models.Transaction.category_id == cat.id,
            models.Transaction.type == "expense"
        ).all()

        total = sum_money(t.amount for t in txs)

        if total > 0:
            breakdown.append({
                "category_name": cat.name,
                "total_amount": float(total)
            })

    return breakdown




@router.get("/{transaction_id}", response_model=schemas.TransactionResponse)
def get_single_transaction(
    transaction_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    transaction = db.query(models.Transaction).filter(
        models.Transaction.id == transaction_id,
        models.Transaction.user_id == current_user.id
    ).first()

    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")

    return transaction


@router.put("/{transaction_id}", response_model=schemas.TransactionResponse)
def update_transaction(
    transaction_id: int,
    updated_data: schemas.TransactionUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    transaction_query = db.query(models.Transaction).filter(
        models.Transaction.id == transaction_id,
        models.Transaction.user_id == current_user.id
    )

    existing_transaction = transaction_query.first()
    if not existing_transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    if existing_transaction.goal_id is not None:
        raise HTTPException(status_code=409, detail="Goal contributions cannot be edited.")

    changes = updated_data.model_dump(exclude_unset=True)
    amount = changes.get("amount", existing_transaction.amount)
    tx_type = changes.get("type", existing_transaction.type)
    if amount is None:
        raise HTTPException(status_code=400, detail="Amount must be greater than 0")
    if amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be greater than 0")
    if tx_type not in ("income", "expense"):
        raise HTTPException(status_code=400, detail="Transaction type must be income or expense")

    effective_category_id = changes.get("category_id", existing_transaction.category_id)
    if effective_category_id is not None:
        category = db.query(models.Category).filter(
            models.Category.id == effective_category_id,
            models.Category.user_id == current_user.id
        ).first()
        if not category:
            raise HTTPException(status_code=404, detail="Category not found")
        if category.type != tx_type:
            raise HTTPException(status_code=400, detail="Category type must match transaction type")

    if "account_id" in changes:
        account = get_owned_account(db, changes["account_id"], current_user.id, lock=True) if changes["account_id"] is not None else None
    elif existing_transaction.account_id is not None:
        account = get_owned_account(db, existing_transaction.account_id, current_user.id, lock=True)
    else:
        account = None
    if account is None:
        raise HTTPException(status_code=400, detail="Choose an account for this transaction")
    if tx_type == "expense" and account and account.type != "credit_card":
        available = build_account(db, account)["balance"]
        if existing_transaction.account_id == account.id and existing_transaction.type == "expense":
            available += float(existing_transaction.amount)
        if amount > available:
            raise HTTPException(status_code=400, detail=f"Insufficient balance in {account.name} (Available: {available:,.2f})")

    for field, value in changes.items():
        setattr(existing_transaction, field, value)

    db.commit()
    db.refresh(existing_transaction)

    check_budget_alerts(db, current_user.id, month_of(existing_transaction.date))
    if existing_transaction.category_id is not None:
        check_budget_alerts(db, current_user.id, month_of(existing_transaction.date), existing_transaction.category_id)

    updated_transaction = existing_transaction
    return updated_transaction


@router.delete("/{transaction_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_transaction(
    transaction_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    transaction_query = db.query(models.Transaction).filter(
        models.Transaction.id == transaction_id,
        models.Transaction.user_id == current_user.id
    )

    transaction = transaction_query.first()
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    if transaction.goal_id is not None:
        raise HTTPException(status_code=409, detail="Goal contributions cannot be deleted.")

    transaction_query.delete(synchronize_session=False)
    db.commit()
    return None
