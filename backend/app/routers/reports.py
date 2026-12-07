from collections import defaultdict

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..metrics import summarize, task_view
from ..models import Task, User
from ..schemas import Summary, TaskView
from ..security import admin_only

router = APIRouter(prefix="/reports", tags=["reports"], dependencies=[Depends(admin_only)])


@router.get("/employees", response_model=list[Summary])
def employees(db: Session = Depends(get_db)):
    grouped = defaultdict(list)
    for task in db.scalars(select(Task)):
        grouped[task.employee_id].append(task)
    users = db.scalars(select(User).where(User.role == "employee").order_by(User.name, User.id))
    return [summarize(user, grouped[user.id]) for user in users]


class EmployeeReport(Summary):
    tasks: list[TaskView]


@router.get("/employees/{employee_id}", response_model=EmployeeReport)
def employee_report(employee_id: int, db: Session = Depends(get_db)):
    user = db.get(User, employee_id)
    if user is None or user.role != "employee":
        raise HTTPException(404, "Employee not found")
    tasks = list(db.scalars(select(Task).where(Task.employee_id == employee_id).order_by(Task.end_date, Task.id)))
    return EmployeeReport(**summarize(user, tasks).model_dump(), tasks=[task_view(task) for task in tasks])
