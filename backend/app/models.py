from datetime import date

from sqlalchemy import CheckConstraint, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from .database import Base


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(254), unique=True)
    password_hash: Mapped[str] = mapped_column(String(100))
    role: Mapped[str] = mapped_column(String(8))
    __table_args__ = (CheckConstraint("role IN ('admin', 'employee')", name="valid_role"),)


class Task(Base):
    __tablename__ = "tasks"
    id: Mapped[int] = mapped_column(primary_key=True)
    project: Mapped[str] = mapped_column(String(120))
    discipline: Mapped[str] = mapped_column(String(120))
    sub_discipline: Mapped[str] = mapped_column(String(120))
    level: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(Text)
    start_date: Mapped[date]
    end_date: Mapped[date]
    actual_completion_date: Mapped[date | None]
    employee_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    __table_args__ = (CheckConstraint("end_date >= start_date", name="valid_schedule"),)
