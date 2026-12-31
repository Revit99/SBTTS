from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..metrics import summarize, task_view
from ..models import Task, User
from ..schemas import validate_days, Completion, Drawings, Summary, TaskDelay, TaskInput, TaskUpdate, TaskView
from ..security import admin_only, current_user

router = APIRouter(prefix="/tasks", tags=["tasks"])


def checked_days(days, start, end):
    try:
        validate_days(days, start, end)
    except ValueError as error:
        raise HTTPException(422, str(error)) from None
    return sorted(day.isoformat() for day in days)


def revision_days(start, target, days):
    if days is None:
        return None
    if target is None:
        raise HTTPException(422, "Select a revised target date first")
    return checked_days(days, start, target)


def validate_revision(reason, target, due):
    if target is None:
        return
    if not reason or reason == "Less productivity by the resource":
        raise HTTPException(422, "Only external delays can have a revised target date")
    if target <= due:
        raise HTTPException(422, "Revised target date must be after the initial target date")


@router.get("", response_model=list[TaskView])
def list_tasks(user: User = Depends(current_user), db: Session = Depends(get_db)):
    query = select(Task).order_by(Task.end_date, Task.id)
    if user.role == "employee":
        query = query.where(Task.employee_id == user.id)
    return [task_view(task, admin=user.role == "admin") for task in db.scalars(query)]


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
    validate_revision(data.delay_reason, data.revised_target_date, data.end_date)
    fields = data.model_dump()
    fields["planned_workdays"] = data.model_dump(mode="json")["planned_workdays"]
    fields["revised_workdays"] = revision_days(data.start_date, data.revised_target_date, data.revised_workdays)
    task = Task(**fields)
    db.add(task)
    db.commit()
    db.refresh(task)
    return task_view(task, admin=True)


@router.put("/{task_id}", response_model=TaskView, dependencies=[Depends(admin_only)])
def edit_task(task_id: int, data: TaskUpdate, db: Session = Depends(get_db)):
    task = db.get(Task, task_id, with_for_update=True)
    if task is None:
        raise HTTPException(404, "Task not found")
    require_employee(db, data.employee_id)
    if task.actual_completion_date is not None:
        if task.employee_id != data.employee_id:
            raise HTTPException(409, "Completed tasks cannot be reassigned")
    elif data.actual_completion_date is not None or data.actual_completion_session is not None:
        raise HTTPException(422, "The employee must record the initial completion")
    completion = data.actual_completion_date or task.actual_completion_date
    if completion is not None and data.start_date > completion:
        raise HTTPException(422, "Start date cannot be after the recorded completion date")
    changes = data.model_dump(exclude={"actual_completion_date", "actual_completion_session"}, exclude_unset=True)
    if "planned_workdays" in changes:
        changes["planned_workdays"] = data.model_dump(mode="json")["planned_workdays"]
    elif task.planned_workdays and (data.start_date != task.start_date or data.end_date != task.end_date):
        raise HTTPException(422, "Review planned workdays after changing dates")
    if data.actual_workdays is not None:
        if not completion:
            raise HTTPException(422, "Only the employee can initially confirm worked days")
        changes["actual_workdays"] = checked_days(data.actual_workdays, data.start_date, completion)
    elif task.actual_workdays:
        checked_days([date.fromisoformat(day) for day in task.actual_workdays], data.start_date, completion)
        changes.pop("actual_workdays", None)
    if "task_type" in changes:
        changes["sheet_count"] = data.sheet_count
    if "drawing_numbers" not in changes and task.drawing_numbers:
        count = changes.get("sheet_count", task.sheet_count) or 0
        if count < len(task.drawing_numbers) and any(task.drawing_numbers[count:]):
            raise HTTPException(422, "Review drawing numbers before reducing the sheet count")
        if count < len(task.drawing_numbers):
            changes["drawing_numbers"] = task.drawing_numbers[:count] or None
    reason = changes.get("delay_reason", task.delay_reason)
    if not reason or reason == "Less productivity by the resource":
        changes.setdefault("revised_target_date", None)
    validate_revision(reason, changes.get("revised_target_date", task.revised_target_date), data.end_date)
    target = changes.get("revised_target_date", task.revised_target_date)
    if "revised_workdays" in changes or target != task.revised_target_date:
        changes["revised_workdays"] = revision_days(data.start_date, target, data.revised_workdays)
    for field, value in changes.items():
        setattr(task, field, value)
    task.actual_completion_date = completion
    if data.actual_completion_session is not None:
        task.actual_completion_session = data.actual_completion_session
    db.commit()
    db.refresh(task)
    return task_view(task, admin=True)


@router.patch(
    "/{task_id}/delay",
    response_model=TaskView,
    dependencies=[Depends(admin_only)],
    description="Record a delay reason and remarks. Completed tasks with an external delay score 100%.",
)
def update_delay(task_id: int, data: TaskDelay, db: Session = Depends(get_db)):
    task = db.get(Task, task_id, with_for_update=True)
    if task is None:
        raise HTTPException(404, "Task not found")
    validate_revision(data.delay_reason, data.revised_target_date, task.end_date)
    task.revised_workdays = revision_days(task.start_date, data.revised_target_date, data.revised_workdays)
    task.revised_target_date = data.revised_target_date
    task.delay_reason = data.delay_reason
    task.delay_remark = data.delay_remark
    db.commit()
    db.refresh(task)
    return task_view(task, admin=True)


@router.patch("/{task_id}/drawings", response_model=TaskView)
def save_drawings(task_id: int, data: Drawings, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if user.role != "employee":
        raise HTTPException(403, "Only the assigned employee can enter drawing numbers")
    task = db.scalar(select(Task).where(Task.id == task_id, Task.employee_id == user.id).with_for_update())
    if task is None:
        raise HTTPException(404, "Task not found")
    if task.actual_completion_date is not None:
        raise HTTPException(409, "This task is already complete")
    if not task.sheet_count or len(data.drawing_numbers) != task.sheet_count:
        raise HTTPException(422, "The drawing fields must match the assigned sheet count")
    task.drawing_numbers = data.drawing_numbers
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
    if task.actual_completion_date is not None:
        raise HTTPException(409, "Task already completed. Ask an admin to correct the completion date.")
    if data.actual_completion_date < task.start_date:
        raise HTTPException(422, "Completion date cannot be before the start date")
    task.actual_workdays = checked_days(data.actual_workdays, task.start_date, data.actual_completion_date)
    task.actual_completion_date = data.actual_completion_date
    task.actual_completion_session = data.actual_completion_session
    db.commit()
    db.refresh(task)
    return task_view(task)
