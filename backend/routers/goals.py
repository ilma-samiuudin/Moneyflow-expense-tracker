from typing import List
from datetime import date, datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
import models, schemas
from utils.jwt import get_current_user, get_db
from utils.money import money_float, percentage, sum_money
from routers.accounts import build_account, get_owned_account

router = APIRouter(prefix="/goals", tags=["Goals"])


def build_goal(goal):
    target = money_float(goal.target_amount)
    saved = money_float(goal.saved_amount)
    progress = percentage(saved, target)

    return {
        "id": goal.id,
        "name": goal.name,
        "target_amount": target,
        "saved_amount": saved,
        "deadline": goal.deadline,
        "progress_percent": progress
    }


def get_owned_goal(db: Session, goal_id: int, user_id: int, lock: bool = False):
    query = db.query(models.Goal).filter(
        models.Goal.id == goal_id,
        models.Goal.user_id == user_id
    )
    if lock:
        query = query.with_for_update()
    goal = query.first()

    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found.")

    return goal


@router.post("/", response_model=schemas.GoalResponse, status_code=status.HTTP_201_CREATED)
def create_goal(
    goal_data: schemas.GoalCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    if goal_data.target_amount <= 0:
        raise HTTPException(status_code=400, detail="Target amount must be greater than 0.")
    if goal_data.deadline and goal_data.deadline.date() <= date.today():
        raise HTTPException(status_code=400, detail="Goal deadline must be in the future")
    new_goal = models.Goal(
        name=goal_data.name,
        target_amount=goal_data.target_amount,
        saved_amount=0,
        deadline=goal_data.deadline,
        user_id=current_user.id
    )

    db.add(new_goal)
    db.commit()
    db.refresh(new_goal)

    return build_goal(new_goal)


@router.get("/", response_model=List[schemas.GoalResponse])
def get_goals(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    goals = db.query(models.Goal).filter(
        models.Goal.user_id == current_user.id
    ).order_by(models.Goal.id.asc()).all()

    return [build_goal(goal) for goal in goals]


@router.get("/{goal_id}", response_model=schemas.GoalResponse)
def get_goal(
    goal_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    return build_goal(get_owned_goal(db, goal_id, current_user.id))


@router.put("/{goal_id}", response_model=schemas.GoalResponse)
def update_goal(
    goal_id: int,
    updated_data: schemas.GoalUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    goal = get_owned_goal(db, goal_id, current_user.id, lock=True)

    changes = updated_data.model_dump(exclude_unset=True)

    if "target_amount" in changes and changes["target_amount"] is not None and changes["target_amount"] <= 0:
        raise HTTPException(status_code=400, detail="Target amount must be greater than 0.")

    if changes.get("deadline") is not None and changes["deadline"].date() <= date.today():
        raise HTTPException(status_code=400, detail="Goal deadline must be in the future")
    if goal.saved_amount > changes.get("target_amount", goal.target_amount):
        raise HTTPException(status_code=400, detail="Saved amount cannot exceed target amount")

    for field, value in changes.items():
        setattr(goal, field, value)

    db.commit()
    db.refresh(goal)

    return build_goal(goal)


@router.post(
    "/{goal_id}/contributions",
    response_model=schemas.GoalContributionResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_goal_contribution(
    goal_id: int,
    contribution_data: schemas.GoalContributionCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    goal = get_owned_goal(db, goal_id, current_user.id, lock=True)
    account = get_owned_account(db, contribution_data.account_id, current_user.id, lock=True)

    if not account.is_active:
        raise HTTPException(status_code=400, detail="Choose an active account.")
    if account.type == "credit_card":
        raise HTTPException(status_code=400, detail="Credit cards cannot be used to fund a goal.")

    amount = money_float(contribution_data.amount)
    updated_saved_amount = sum_money([goal.saved_amount, amount])
    if updated_saved_amount > sum_money([goal.target_amount]):
        raise HTTPException(status_code=400, detail="Contribution exceeds the remaining goal amount.")

    available = build_account(db, account)["balance"]
    if amount > available:
        raise HTTPException(
            status_code=400,
            detail=f"Insufficient balance in {account.name} (Available: {available:,.2f})",
        )

    transaction = models.Transaction(
        amount=amount,
        type="transfer_out",
        description=f"Added to goal: {goal.name}",
        date=datetime.now(),
        user_id=current_user.id,
        account_id=account.id,
        goal_id=goal.id,
    )
    goal.saved_amount = money_float(updated_saved_amount)
    db.add(transaction)
    db.commit()
    db.refresh(transaction)

    return {
        "id": transaction.id,
        "amount": amount,
        "date": transaction.date,
        "account_name": account.name,
    }


@router.get(
    "/{goal_id}/contributions",
    response_model=List[schemas.GoalContributionResponse],
)
def get_goal_contributions(
    goal_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    get_owned_goal(db, goal_id, current_user.id)
    contributions = (
        db.query(models.Transaction, models.Account.name)
        .join(models.Account, models.Account.id == models.Transaction.account_id)
        .filter(
            models.Transaction.goal_id == goal_id,
            models.Transaction.user_id == current_user.id,
        )
        .order_by(models.Transaction.date.desc(), models.Transaction.id.desc())
        .all()
    )

    return [
        {
            "id": transaction.id,
            "amount": transaction.amount,
            "date": transaction.date,
            "account_name": account_name,
        }
        for transaction, account_name in contributions
    ]


@router.delete("/{goal_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_goal(
    goal_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    goal = get_owned_goal(db, goal_id, current_user.id, lock=True)

    db.delete(goal)
    db.commit()

    return None
