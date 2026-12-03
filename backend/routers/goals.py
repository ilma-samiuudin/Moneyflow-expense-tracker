from typing import List
from datetime import date
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
import models, schemas
from utils.jwt import get_current_user, get_db
from utils.money import money_float, percentage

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


def get_owned_goal(db: Session, goal_id, user_id):
    goal = db.query(models.Goal).filter(
        models.Goal.id == goal_id,
        models.Goal.user_id == user_id
    ).first()

    if not goal:
        raise HTTPException(status_code=404, detail="Goal nahi mili")

    return goal


@router.post("/", response_model=schemas.GoalResponse, status_code=status.HTTP_201_CREATED)
def create_goal(
    goal_data: schemas.GoalCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    if goal_data.target_amount <= 0:
        raise HTTPException(status_code=400, detail="Target amount 0 se zyada hona chahiye")
    if goal_data.deadline and goal_data.deadline.date() <= date.today():
        raise HTTPException(status_code=400, detail="Goal deadline must be in the future")
    if goal_data.saved_amount > goal_data.target_amount:
        raise HTTPException(status_code=400, detail="Saved amount cannot exceed target amount")

    new_goal = models.Goal(
        name=goal_data.name,
        target_amount=goal_data.target_amount,
        saved_amount=goal_data.saved_amount,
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

    goal = get_owned_goal(db, goal_id, current_user.id)

    changes = updated_data.model_dump(exclude_unset=True)

    if "target_amount" in changes and changes["target_amount"] is not None and changes["target_amount"] <= 0:
        raise HTTPException(status_code=400, detail="Target amount 0 se zyada hona chahiye")

    if "saved_amount" in changes and changes["saved_amount"] is not None and changes["saved_amount"] < 0:
        raise HTTPException(status_code=400, detail="Saved amount negative nahi ho sakta")
    if changes.get("deadline") is not None and changes["deadline"].date() <= date.today():
        raise HTTPException(status_code=400, detail="Goal deadline must be in the future")
    if changes.get("saved_amount", goal.saved_amount) > changes.get("target_amount", goal.target_amount):
        raise HTTPException(status_code=400, detail="Saved amount cannot exceed target amount")

    for field, value in changes.items():
        setattr(goal, field, value)

    db.commit()
    db.refresh(goal)

    return build_goal(goal)


@router.delete("/{goal_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_goal(
    goal_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    goal = get_owned_goal(db, goal_id, current_user.id)

    db.delete(goal)
    db.commit()

    return None
