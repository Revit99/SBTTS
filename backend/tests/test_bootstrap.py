import bcrypt
import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app import bootstrap
from app.database import Base
from app.models import User


@pytest.fixture
def bootstrap_db(monkeypatch):
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    monkeypatch.setattr(bootstrap, "engine", lambda: engine)
    for prefix in ("ADMIN", "EMPLOYEE"):
        for suffix in ("EMAIL", "PASSWORD", "NAME"):
            monkeypatch.delenv(f"{prefix}_{suffix}", raising=False)
    yield engine
    engine.dispose()


def test_bootstraps_both_roles_without_overwriting_passwords(bootstrap_db, monkeypatch):
    monkeypatch.setenv("ADMIN_EMAIL", "demo-admin@example.com")
    monkeypatch.setenv("ADMIN_PASSWORD", "test-admin-password")
    monkeypatch.setenv("EMPLOYEE_EMAIL", "demo-employee@example.com")
    monkeypatch.setenv("EMPLOYEE_PASSWORD", "test-employee-password")
    bootstrap.main()
    monkeypatch.setenv("EMPLOYEE_PASSWORD", "test-different-password")
    bootstrap.main()

    with Session(bootstrap_db) as db:
        users = {user.role: user for user in db.scalars(select(User))}
        assert set(users) == {"admin", "employee"}
        assert users["admin"].email == "demo-admin@example.com"
        assert users["employee"].email == "demo-employee@example.com"
        assert bcrypt.checkpw(b"test-admin-password", users["admin"].password_hash.encode())
        assert bcrypt.checkpw(b"test-employee-password", users["employee"].password_hash.encode())


def test_incomplete_employee_configuration_creates_no_accounts(bootstrap_db, monkeypatch):
    monkeypatch.setenv("ADMIN_EMAIL", "demo-admin@example.com")
    monkeypatch.setenv("ADMIN_PASSWORD", "test-admin-password")
    monkeypatch.setenv("EMPLOYEE_EMAIL", "demo-employee@example.com")
    with pytest.raises(SystemExit, match="EMPLOYEE_PASSWORD"):
        bootstrap.main()
    with Session(bootstrap_db) as db:
        assert db.scalars(select(User)).first() is None
