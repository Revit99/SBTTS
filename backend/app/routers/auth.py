import bcrypt
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User
from ..schemas import EmployeeCreate, Login, SessionView, UserView
from ..security import admin_only, current_user, hash_password, issue_token

router = APIRouter(prefix="/auth", tags=["accounts"])
dummy_hash = bcrypt.hashpw(b"unused-password", bcrypt.gensalt())


@router.post("/login", response_model=SessionView)
def login(data: Login, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    valid = bcrypt.checkpw(data.password.encode(), user.password_hash.encode() if user else dummy_hash)
    if user is None or not valid:
        raise HTTPException(401, "Invalid email or password")
    return SessionView(access_token=issue_token(user), user=user)


@router.get("/me", response_model=UserView)
def me(user: User = Depends(current_user)):
    return user


@router.post("/employees", response_model=UserView, status_code=201, dependencies=[Depends(admin_only)])
def create_employee(data: EmployeeCreate, db: Session = Depends(get_db)):
    user = User(name=data.name, email=data.email.lower(), role="employee", password_hash=hash_password(data.password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "An account already uses this email") from None
    db.refresh(user)
    return user
