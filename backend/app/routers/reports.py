from collections import defaultdict
from datetime import date
from io import BytesIO

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from openpyxl import Workbook
from openpyxl.styles import Font
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..metrics import summarize, task_view
from ..models import Task, User
from ..schemas import Summary, TaskView
from ..security import admin_only

router = APIRouter(prefix="/reports", tags=["reports"], dependencies=[Depends(admin_only)])
COLUMNS = (
    ("name", "Employee", 28),
    ("email", "Email", 36),
    ("rating", "Rating out of 5", 17),
    ("efficiency", "Efficiency", 15),
    ("assigned", "Assigned", 12),
    ("completed", "Completed", 13),
    ("on_time", "On time", 12),
    ("late", "Late", 10),
    ("pending", "Pending", 12),
    ("low_productivity", "Less productivity by resource", 31),
    ("new_site_info", "New information from site", 29),
    ("delayed_site_info", "Delayed information from site", 31),
    ("revised_site_info", "Revised information from site", 31),
    ("acc_issue", "ACC issue", 13),
    ("internet_issue", "Internet issue", 16),
    ("sheet_creation", "Sheet creation", 18),
    ("sheet_revision", "Sheet revision", 18),
    ("modelling_assigned", "Modelling man-days assigned", 34),
    ("modelling_taken", "Modelling man-days taken", 32),
)
SORT_KEYS = {key for key, _, _ in COLUMNS}
LEGACY_SORTS = {"name": "name:asc", "name_desc": "name:desc", "efficiency": "efficiency:desc",
                "efficiency_asc": "efficiency:asc", "completed": "completed:desc"}


def column_value(row: Summary, key: str):
    return getattr(row.employee if key in ("name", "email") else row, key)


def tasks_in_period(from_date: date | None = None, to_date: date | None = None):
    if from_date is not None and to_date is not None and from_date > to_date:
        raise HTTPException(422, "From date must be on or before To date")
    query = select(Task)
    if from_date is not None:
        query = query.where(Task.end_date >= from_date)
    if to_date is not None:
        query = query.where(Task.end_date <= to_date)
    return query


def employee_summaries(db, query, sort: str):
    key, _, direction = LEGACY_SORTS.get(sort, sort).partition(":")
    if key not in SORT_KEYS or direction not in ("asc", "desc"):
        raise HTTPException(422, "Invalid employee summary sort")
    grouped = defaultdict(list)
    for task in db.scalars(query):
        grouped[task.employee_id].append(task)
    users = db.scalars(select(User).where(User.role == "employee").order_by(User.id))
    rows = [summarize(user, grouped[user.id]) for user in users]
    rows.sort(key=lambda row: row.employee.name.casefold())
    scored = [row for row in rows if column_value(row, key) is not None]
    return sorted(scored, key=lambda row: sort_value(column_value(row, key)), reverse=direction == "desc") + [
        row for row in rows if column_value(row, key) is None
    ]


def sort_value(value):
    return value.casefold() if isinstance(value, str) else value


@router.get("/employees", response_model=list[Summary])
def employees(sort: str = "name", query=Depends(tasks_in_period), db: Session = Depends(get_db)):
    return employee_summaries(db, query, sort)


@router.get("/employees.xlsx", description="Download employee summaries with reporting dates, delay counts, sheet totals and modelling man-days.")
def export_employees(
    sort: str = "name", from_date: date | None = None, to_date: date | None = None,
    db: Session = Depends(get_db),
):
    query = tasks_in_period(from_date, to_date)
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Employee summaries"
    sheet.append(["Employee Efficiency Report"])
    sheet.merge_cells("A1:S1")
    sheet["A1"].font = Font(bold=True, size=16)
    sheet.row_dimensions[1].height = 24
    sheet.append(["From date", from_date or "No start limit"])
    sheet.append(["To date", to_date or "No end limit"])
    for row_number in (2, 3):
        sheet.cell(row_number, 1).font = Font(bold=True)
        sheet.cell(row_number, 2).number_format = "dd mmm yyyy"
    sheet.append(["Period is based on planned task end dates. Both selected dates are included."])
    sheet.merge_cells("A4:S4")
    sheet.append([label for _, label, _ in COLUMNS])
    header_row = sheet.max_row
    for cell in sheet[header_row]:
        cell.font = Font(bold=True)
    for row in employee_summaries(db, query, sort):
        values = [column_value(row, key) for key, _, _ in COLUMNS]
        values[3] = row.efficiency / 100 if row.efficiency is not None else None
        sheet.append(values)
        sheet.cell(sheet.max_row, 1).data_type = "s"
        sheet.cell(sheet.max_row, 2).data_type = "s"
        sheet.cell(sheet.max_row, 3).number_format = "0.00"
        sheet.cell(sheet.max_row, 4).number_format = "0.00%"
    sheet.freeze_panes = f"C{header_row + 1}"
    sheet.auto_filter.ref = f"A{header_row}:S{sheet.max_row}"
    for column, (_, _, width) in zip("ABCDEFGHIJKLMNOPQRS", COLUMNS):
        sheet.column_dimensions[column].width = width
    output = BytesIO()
    workbook.save(output)
    return Response(
        output.getvalue(), media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="employee-summaries.xlsx"'},
    )


class EmployeeReport(Summary):
    tasks: list[TaskView]


@router.get("/employees/{employee_id}", response_model=EmployeeReport)
def employee_report(employee_id: int, query=Depends(tasks_in_period), db: Session = Depends(get_db)):
    user = db.get(User, employee_id)
    if user is None or user.role != "employee":
        raise HTTPException(404, "Employee not found")
    tasks = list(db.scalars(query.where(Task.employee_id == employee_id).order_by(Task.end_date, Task.id)))
    return EmployeeReport(**summarize(user, tasks).model_dump(), tasks=[task_view(task, admin=True) for task in tasks])
