from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import models, schemas
from utils.jwt import get_current_user, get_db

router = APIRouter(prefix="/settings", tags=["Settings"])

THEMES = ["light", "dark"]


def get_or_create_settings(db: Session, user_id):
    settings = db.query(models.UserSetting).filter(
        models.UserSetting.user_id == user_id
    ).first()

    if not settings:
        settings = models.UserSetting(theme="light", user_id=user_id)
        db.add(settings)
        db.commit()
        db.refresh(settings)

    return settings


@router.get("/", response_model=schemas.UserSettingsResponse)
def get_settings(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    return get_or_create_settings(db, current_user.id)


@router.put("/", response_model=schemas.UserSettingsResponse)
def update_settings(
    settings_data: schemas.UserSettingsUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    if settings_data.theme not in THEMES:
        raise HTTPException(status_code=400, detail="Theme light ya dark honi chahiye")

    settings = get_or_create_settings(db, current_user.id)
    setattr(settings, "theme", settings_data.theme)

    db.commit()
    db.refresh(settings)

    return settings
