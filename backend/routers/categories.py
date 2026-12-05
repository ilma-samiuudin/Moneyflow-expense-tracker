from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from typing import List
import models, schemas
from utils.defaults import seed_default_categories
from utils.jwt import get_current_user, get_db

router = APIRouter(prefix="/categories", tags=["Categories"])

@router.post("/", response_model=schemas.Category, status_code=status.HTTP_201_CREATED)
def create_category(
    category_data: schemas.CategoryCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    name = category_data.name.strip()
    if not name or category_data.type not in ("income", "expense"):
        raise HTTPException(status_code=400, detail="Category name and valid type are required")
    existing = db.query(models.Category).filter(
        models.Category.user_id == current_user.id,
        models.Category.type == category_data.type,
        models.Category.name.ilike(name),
    ).first()
    if existing:
        raise HTTPException(status_code=409, detail="A category with this name and type already exists")

    new_category = models.Category(
        name=name,
        type=category_data.type,
        user_id=current_user.id
    )

    db.add(new_category)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="A category with this name and type already exists")
    db.refresh(new_category)
    return new_category

@router.get("/", response_model=List[schemas.Category])
def get_categories(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)

):

    seed_default_categories(db, int(str(current_user.id)))

    categories = db.query(models.Category).filter(models.Category.user_id == current_user.id).order_by(models.Category.id.asc()).all()
    seen = set()
    result = []
    for category in categories:
        key = (category.name.strip().casefold(), category.type)
        if key in seen:
            continue
        seen.add(key)
        result.append(category)
    return result

@router.put("/{category_id}", response_model=schemas.Category)
def update_category(
    category_id: int,
    category_data: schemas.CategoryUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    category = db.query(models.Category).filter(
        models.Category.id == category_id,
        models.Category.user_id == current_user.id
    ).first()

    if not category:
        raise HTTPException(status_code=404, detail="Category not found.")

    changes = category_data.model_dump(exclude_unset=True)
    candidate_name = changes.get("name", category.name).strip()
    candidate_type = changes.get("type", category.type)
    if not candidate_name or candidate_type not in ("income", "expense"):
        raise HTTPException(status_code=400, detail="Category name and valid type are required")
    duplicate = db.query(models.Category).filter(
        models.Category.user_id == current_user.id,
        models.Category.id != category.id,
        models.Category.type == candidate_type,
        models.Category.name.ilike(candidate_name),
    ).first()
    if duplicate:
        raise HTTPException(status_code=409, detail="A category with this name and type already exists")
    changes["name"] = candidate_name

    for field, value in changes.items():
        setattr(category, field, value)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="A category with this name and type already exists")
    db.refresh(category)

    return category

@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_category(
    category_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    category = db.query(models.Category).filter(
        models.Category.id == category_id,
        models.Category.user_id == current_user.id
    ).first()

    if not category:
        raise HTTPException(status_code=404, detail="Category not found.")

    transactions = db.query(models.Transaction).filter(
        models.Transaction.category_id == category.id
    ).count()

    if transactions:
        raise HTTPException(
            status_code=409,
            detail=f"This category has {transactions} transactions. Remove or reassign them before deleting the category."
        )

    rules = db.query(models.RecurringRule).filter(
        models.RecurringRule.category_id == category.id
    ).count()

    if rules:
        raise HTTPException(
            status_code=409,
            detail=f"This category is used by {rules} recurring rules. Remove or reassign them before deleting the category."
        )

    db.delete(category)
    db.commit()

    return None
