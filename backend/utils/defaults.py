from sqlalchemy.orm import Session

import models

DEFAULT_CATEGORIES = [
    ("Salary", "income"),
    ("Freelance", "income"),
    ("Rent", "expense"),
    ("Food", "expense"),
    ("Transport", "expense"),
    ("Shopping", "expense"),
    ("Bills", "expense"),
    ("Health", "expense"),
]


def seed_default_categories(db: Session, user_id: int) -> int:
    """User ke paas koi category na ho to default set bana deta hai."""

    existing = db.query(models.Category).filter(models.Category.user_id == user_id).count()

    if existing:
        return 0

    for name, category_type in DEFAULT_CATEGORIES:
        db.add(models.Category(name=name, type=category_type, user_id=user_id))

    db.commit()

    return len(DEFAULT_CATEGORIES)
