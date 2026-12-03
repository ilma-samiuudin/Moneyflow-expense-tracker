from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
import models, schemas
from utils.jwt import get_current_user, get_db
from utils.notifications import check_budget_alerts
from utils.dates import is_valid_month, month_bounds
from utils.money import money_float, sum_money

router = APIRouter(prefix="/budgets", tags=["Budgets"])

@router.post("/", response_model=schemas.BudgetStatusResponse)
def set_budget(
    budget_data: schemas.CreateBudget,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    if not is_valid_month(budget_data.month):
        raise HTTPException(status_code=400, detail="Month YYYY-MM format me hona chahiye")
    if budget_data.monthly_limit <= 0:
        raise HTTPException(status_code=400, detail="Budget limit must be greater than 0")
    if budget_data.category_id is not None and not db.query(models.Category).filter(
        models.Category.id == budget_data.category_id,
        models.Category.user_id == current_user.id,
        models.Category.type == "expense",
    ).first():
        raise HTTPException(status_code=404, detail="Category not found")

    existing_budget = db.query(models.Budget).filter(
        models.Budget.user_id == current_user.id,
        models.Budget.month == budget_data.month,
        models.Budget.category_id == budget_data.category_id
    ).first()

    if existing_budget:
        setattr(existing_budget, "monthly_limit", budget_data.monthly_limit)
        db.commit()
        db.refresh(existing_budget)

    else:
        new_budget = models.Budget(
            monthly_limit=budget_data.monthly_limit,
            month=budget_data.month,
            category_id=budget_data.category_id,
            user_id=current_user.id
        )

        db.add(new_budget)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            existing_budget = db.query(models.Budget).filter(
                models.Budget.user_id == current_user.id,
                models.Budget.month == budget_data.month,
                models.Budget.category_id == budget_data.category_id,
            ).first()
            if existing_budget is None:
                raise
            existing_budget.monthly_limit = budget_data.monthly_limit
            db.commit()

    check_budget_alerts(db, current_user.id, budget_data.month, budget_data.category_id)

    return _budget_status(budget_data.month, db, current_user, budget_data.category_id)

@router.get("/status/{month}", response_model=schemas.BudgetStatusResponse)
def get_budget_status(
    month: str,
    category_id: int | None = Query(None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    if not is_valid_month(month):
        raise HTTPException(status_code=400, detail="Month YYYY-MM format me hona chahiye")

    return _budget_status(month, db, current_user, category_id)


def _budget_status(month, db, current_user, category_id=None):
    budget = db.query(models.Budget).filter(
        models.Budget.user_id == current_user.id,
        models.Budget.month == month,
        models.Budget.category_id == category_id
    ).first()

    if not budget:
        raise HTTPException(status_code=404, detail="Is mahine ka budget set nahi hai")

    start, end = month_bounds(month)

    spent_query = db.query(models.Transaction.amount).filter(
        models.Transaction.user_id == current_user.id,
        models.Transaction.type == "expense",
        models.Transaction.date >= start,
        models.Transaction.date < end
    )
    if category_id is not None:
        spent_query = spent_query.filter(models.Transaction.category_id == category_id)
    total_spent = float(sum_money(value for (value,) in spent_query.all()))

    limit = money_float(budget.monthly_limit)
    remaining = money_float(limit - total_spent)

    if total_spent >= limit:
        alert = "Monthly budget limit exceeded"
    elif total_spent >= (0.8 * limit):
        alert = "Monthly budget is at least 80% used"
    else:
        alert = "Spending is within the monthly budget"

    return {
        "month": month,
        "monthly_limit": limit,
        "total_spent": total_spent,
        "remaining_budget": remaining,
        "alert_message": alert,
        "category_id": category_id,
    }


    
    
