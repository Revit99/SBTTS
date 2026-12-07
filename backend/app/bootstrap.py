import os
from typing import Literal

from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from .database import engine
from .models import User
from .schemas import EmployeeCreate
from .security import hash_password


def read_account(role: Literal["admin", "employee"], default_name: str) -> EmployeeCreate | None:
    prefix = role.upper()
    email = os.getenv(f"{prefix}_EMAIL")
    password = os.getenv(f"{prefix}_PASSWORD")
    if not (email or password):
        return None

    try:
        return EmployeeCreate(email=email, password=password, name=os.getenv(f"{prefix}_NAME", default_name))
    except ValidationError:
        raise SystemExit(
            f"Set a valid {prefix}_EMAIL, a {prefix}_PASSWORD of at least 8 characters "
            f"and at most 72 UTF-8 bytes, and a valid {prefix}_NAME if provided."
        ) from None


def main():
    accounts = (
        ("admin", read_account("admin", "Administrator")),
        ("employee", read_account("employee", "Sample Employee")),
    )
    configured = [(role, account) for role, account in accounts if account is not None]
    if not configured:
        return
    if len({account.email.lower() for _, account in configured}) != len(configured):
        raise SystemExit("ADMIN_EMAIL and EMPLOYEE_EMAIL must be different")

    with Session(engine()) as db:
        for role, account in configured:
            email = account.email.lower()
            existing = db.scalar(select(User).where(User.email == email))
            if existing is not None:
                if existing.role != role:
                    raise SystemExit(f"{role.upper()}_EMAIL is already assigned to a different role")
                continue
            db.add(User(name=account.name, email=email, role=role, password_hash=hash_password(account.password)))
        db.commit()


if __name__ == "__main__":
    main()
