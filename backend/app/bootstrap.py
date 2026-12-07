import os

from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from .database import engine
from .models import User
from .schemas import EmployeeCreate
from .security import hash_password


def main():
    email = os.getenv("ADMIN_EMAIL")
    password = os.getenv("ADMIN_PASSWORD")
    if not (email or password):
        return
    try:
        data = EmployeeCreate(email=email, password=password, name=os.getenv("ADMIN_NAME", "Administrator"))
    except ValidationError:
        raise SystemExit("Set a valid ADMIN_EMAIL and an ADMIN_PASSWORD of at least 8 characters and at most 72 UTF-8 bytes") from None
    with Session(engine()) as db:
        existing = db.scalar(select(User).where(User.email == data.email.lower()))
        if existing is not None:
            if existing.role != "admin":
                raise SystemExit("ADMIN_EMAIL is already assigned to an employee")
            return
        db.add(User(name=data.name, email=data.email.lower(), role="admin", password_hash=hash_password(data.password)))
        db.commit()


if __name__ == "__main__":
    main()
