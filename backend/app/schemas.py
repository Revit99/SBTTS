from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator, model_validator


Label = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Description = Annotated[str, StringConstraints(strip_whitespace=True, max_length=4000)]
Session = Literal["Forenoon", "Afternoon"]
TaskType = Literal["Modelling", "Sheet creation", "Sheet revision"]
DelayReason = Literal[
    "New information from site", "Delayed information from site", "Revised information from site",
    "Less productivity by the resource", "ACC issue", "Internet issue",
]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Login(Input):
    email: EmailStr
    password: str

    @field_validator("password")
    @classmethod
    def password_length(cls, value):
        if not 1 <= len(value.encode()) <= 72:
            raise ValueError("Password must contain 1 to 72 UTF-8 bytes")
        return value


class EmployeeCreate(Login):
    name: Label

    @field_validator("password")
    @classmethod
    def minimum_length(cls, value):
        if len(value) < 8:
            raise ValueError("Password must contain at least 8 characters")
        return value


class UserView(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    email: str
    role: Literal["admin", "employee"]


class SessionView(BaseModel):
    access_token: str
    user: UserView


def validate_days(days, start, end):
    if not days or len(set(days)) != len(days):
        raise ValueError("Select at least one working day without duplicates")
    if any(day < start or day > end for day in days):
        raise ValueError("Select working days within the task dates")
    if any(day.weekday() == 6 for day in days):
        raise ValueError("Sundays cannot be selected")


class TaskInput(Input):
    planned_workdays: list[date] | None = None
    project: Label
    building: Label | None = None
    discipline: Label
    sub_discipline: Label
    level: Label
    description: Description = ""
    start_date: date
    start_session: Session | None = None
    end_date: date
    end_session: Session | None = None
    task_type: TaskType | None = None
    sheet_count: int | None = Field(default=None, ge=1, le=2147483647)
    delay_reason: DelayReason | None = None
    revised_target_date: date | None = None
    revised_workdays: list[date] | None = None
    delay_remark: Description | None = None
    employee_id: int

    @model_validator(mode="after")
    def ordered_dates(self):
        if self.planned_workdays is not None:
            validate_days(self.planned_workdays, self.start_date, self.end_date)
        if self.end_date < self.start_date:
            raise ValueError("End date must be on or after start date")
        if self.end_date == self.start_date and self.start_session == "Afternoon" and self.end_session == "Forenoon":
            raise ValueError("End session must be on or after the start session")
        if (self.task_type in ("Sheet creation", "Sheet revision")) != (self.sheet_count is not None):
            raise ValueError("Enter a positive sheet count for sheet creation or revision only")
        return self


class Completion(Input):
    actual_workdays: list[date]
    actual_completion_date: date
    actual_completion_session: Session


class TaskDelay(Input):
    delay_reason: DelayReason | None
    revised_target_date: date | None = None
    revised_workdays: list[date] | None = None
    delay_remark: Description | None


class TaskUpdate(TaskInput):
    actual_workdays: list[date] | None = None
    actual_completion_date: date | None = None
    actual_completion_session: Session | None = None


class Drawings(Input):
    drawing_numbers: list[Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)]]

    @field_validator("drawing_numbers")
    @classmethod
    def unique_drawings(cls, numbers):
        seen = {}
        for position, number in enumerate(numbers, 1):
            if not number:
                continue
            key = number.casefold()
            if key in seen:
                raise ValueError(f"Sheets {seen[key]} and {position} have the same drawing number")
            seen[key] = position
        return numbers


class TaskView(TaskInput):
    actual_workdays: list[date] | None
    revised_days: float | None
    drawing_numbers: list[str] | None
    model_config = ConfigDict(from_attributes=True)
    id: int
    actual_completion_date: date | None
    actual_completion_session: Session | None
    assigned_days: float
    actual_days: float | None
    efficiency: float | None


class Summary(BaseModel):
    low_productivity: int = 0
    new_site_info: int = 0
    delayed_site_info: int = 0
    revised_site_info: int = 0
    acc_issue: int = 0
    internet_issue: int = 0
    sheet_creation: int = 0
    sheet_revision: int = 0
    modelling_assigned: float = 0
    modelling_taken: float = 0
    employee: UserView
    assigned: int
    completed: int
    on_time: int
    late: int
    pending: int
    efficiency: float | None
    rating: float | None
