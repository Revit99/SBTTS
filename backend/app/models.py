from datetime import date

from sqlalchemy import JSON, CheckConstraint, ForeignKey, String, Text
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
    building: Mapped[str | None] = mapped_column(String(120))
    discipline: Mapped[str] = mapped_column(String(120))
    sub_discipline: Mapped[str] = mapped_column(String(120))
    level: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(Text)
    start_date: Mapped[date]
    start_session: Mapped[str | None] = mapped_column(String(9))
    end_date: Mapped[date]
    end_session: Mapped[str | None] = mapped_column(String(9))
    task_type: Mapped[str | None] = mapped_column(String(20))
    sheet_count: Mapped[int | None]
    revised_workdays: Mapped[list[str] | None] = mapped_column(JSON)
    planned_workdays: Mapped[list[str] | None] = mapped_column(JSON)
    actual_workdays: Mapped[list[str] | None] = mapped_column(JSON)
    drawing_numbers: Mapped[list[str] | None] = mapped_column(JSON)
    delay_reason: Mapped[str | None] = mapped_column(String(60))
    revised_target_date: Mapped[date | None]
    delay_remark: Mapped[str | None] = mapped_column(Text)
    actual_completion_date: Mapped[date | None]
    actual_completion_session: Mapped[str | None] = mapped_column(String(9))
    employee_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    __table_args__ = (CheckConstraint("end_date >= start_date", name="valid_schedule"),)
