from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..metrics import summarize, task_view
from ..models import Task, User
from ..schemas import Completion, Summary, TaskInput, TaskView
from ..security import admin_only, current_user

router = APIRouter(prefix="/tasks", tags=["tasks"])


@router.get("", response_model=list[TaskView])
def list_tasks(user: User = Depends(current_user), db: Session = Depends(get_db)):
    query = select(Task).order_by(Task.end_date, Task.id)
    if user.role == "employee":
        query = query.where(Task.employee_id == user.id)
    return [task_view(task) for task in db.scalars(query)]


@router.get("/my-summary", response_model=Summary)
def my_summary(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return summarize(user, list(db.scalars(select(Task).where(Task.employee_id == user.id))))


def require_employee(db, employee_id):
    employee = db.get(User, employee_id)
    if employee is None or employee.role != "employee":
        raise HTTPException(422, "Select a valid employee")


@router.post("", response_model=TaskView, status_code=201, dependencies=[Depends(admin_only)])
def create_task(data: TaskInput, db: Session = Depends(get_db)):
    require_employee(db, data.employee_id)
    task = Task(**data.model_dump())
    db.add(task)
    db.commit()
    db.refresh(task)
    return task_view(task)


@router.put("/{task_id}", response_model=TaskView, dependencies=[Depends(admin_only)])
def edit_task(task_id: int, data: TaskInput, db: Session = Depends(get_db)):
    task = db.get(Task, task_id, with_for_update=True)
    if task is None:
        raise HTTPException(404, "Task not found")
    require_employee(db, data.employee_id)
    if task.actual_completion_date is not None:
        if task.employee_id != data.employee_id:
            raise HTTPException(409, "Completed tasks cannot be reassigned")
        if data.start_date > task.actual_completion_date:
            raise HTTPException(422, "Start date cannot be after the recorded completion date")
    for field, value in data.model_dump().items():
        setattr(task, field, value)
    db.commit()
    db.refresh(task)
    return task_view(task)


@router.patch("/{task_id}/completion", response_model=TaskView)
def save_completion(task_id: int, data: Completion, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if user.role != "employee":
        raise HTTPException(403, "Only the assigned employee can record completion")
    task = db.scalar(select(Task).where(Task.id == task_id, Task.employee_id == user.id).with_for_update())
    if task is None:
        raise HTTPException(404, "Task not found")
    if data.actual_completion_date < task.start_date:
        raise HTTPException(422, "Completion date cannot be before the start date")
    task.actual_completion_date = data.actual_completion_date
    db.commit()
    db.refresh(task)
    return task_view(task)
