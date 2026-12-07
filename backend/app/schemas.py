from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, StringConstraints, field_validator, model_validator


Label = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Description = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]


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


class TaskInput(Input):
    project: Label
    discipline: Label
    sub_discipline: Label
    level: Label
    description: Description
    start_date: date
    end_date: date
    employee_id: int

    @model_validator(mode="after")
    def ordered_dates(self):
        if self.end_date < self.start_date:
            raise ValueError("End date must be on or after start date")
        return self


class Completion(Input):
    actual_completion_date: date


class TaskView(TaskInput):
    model_config = ConfigDict(from_attributes=True)
    id: int
    actual_completion_date: date | None
    efficiency: int | None


class Summary(BaseModel):
    employee: UserView
    assigned: int
    completed: int
    on_time: int
    late: int
    pending: int
    efficiency: float | None
    rating: float | None
