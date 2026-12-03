from typing import cast
from fastapi import APIRouter, HTTPException, status, Depends
from sqlalchemy.orm import Session
import models, schemas
from utils.crypto import hash_password, verify_password
from utils.defaults import seed_default_categories
from utils.jwt import create_access_token, get_current_user, get_db
from utils.ratelimit import rate_limit


router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=schemas.UserResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("register", max_attempts=10))],
)
def register_user(user_data: schemas.UserCreate, db: Session = Depends(get_db)):
    db_user = db.query(models.User).filter(models.User.email == user_data.email).first()
    if db_user:
        raise HTTPException(status_code=400, detail="An account with this email already exists.")

    encrypted_pwd = hash_password(user_data.password)

    new_user = models.User(
        name=user_data.name,
        email=user_data.email,
        hashed_password=encrypted_pwd
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    seed_default_categories(db, int(str(new_user.id)))

    return new_user


@router.post(
    "/login",
    response_model=schemas.Token,
    dependencies=[Depends(rate_limit("login", max_attempts=15))],
)
def login_user(user_crdentials: schemas.UserLogin, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == user_crdentials.email).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    if not verify_password(user_crdentials.password, cast(str, user.hashed_password)):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    access_token = create_access_token(data={"user_id": user.id})

    return {"access_token": access_token, "token_type": "bearer"}


@router.get("/me", response_model=schemas.UserResponse)
def get_me(current_user: models.User = Depends(get_current_user)):
    return current_user


@router.put("/me", response_model=schemas.UserResponse)
def update_me(
    user_data: schemas.UserUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    user = db.query(models.User).filter(models.User.id == current_user.id).first()

    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account not found.")

    changes = user_data.model_dump(exclude_unset=True)

    if "email" in changes and changes["email"] != user.email:
        existing = db.query(models.User).filter(models.User.email == changes["email"]).first()
        if existing is not None:
            raise HTTPException(status_code=400, detail="An account with this email already exists.")

    for field, value in changes.items():
        setattr(user, field, value)

    db.commit()
    db.refresh(user)

    return user


@router.put("/password", dependencies=[Depends(rate_limit("password-change", max_attempts=10))])
def change_password(
    password_data: schemas.PasswordChange,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    user = db.query(models.User).filter(models.User.id == current_user.id).first()

    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account not found.")

    if not verify_password(password_data.current_password, cast(str, user.hashed_password)):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")

    if len(password_data.new_password) < 8:
        raise HTTPException(status_code=400, detail="New password must be at least 8 characters")

    if len(password_data.new_password.encode("utf-8")) > 72:
        raise HTTPException(status_code=400, detail="New password must be 72 bytes or fewer")

    setattr(user, "hashed_password", hash_password(password_data.new_password))
    db.commit()

    return {"message": "Password updated."}


@router.post("/refresh", response_model=schemas.Token)
def refresh_token(current_user: models.User = Depends(get_current_user)):
    access_token = create_access_token(data={"user_id": current_user.id})

    return {"access_token": access_token, "token_type": "bearer"}
