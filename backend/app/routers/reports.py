from collections import defaultdict
from datetime import date
from io import BytesIO
from typing import Literal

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
Sort = Literal["name", "name_desc", "efficiency", "efficiency_asc", "completed"]


def tasks_in_period(from_date: date | None = None, to_date: date | None = None):
    if from_date is not None and to_date is not None and from_date > to_date:
        raise HTTPException(422, "From date must be on or before To date")
    query = select(Task)
    if from_date is not None:
        query = query.where(Task.end_date >= from_date)
    if to_date is not None:
        query = query.where(Task.end_date <= to_date)
    return query


def employee_summaries(db, query, sort: Sort):
    grouped = defaultdict(list)
    for task in db.scalars(query):
        grouped[task.employee_id].append(task)
    users = db.scalars(select(User).where(User.role == "employee").order_by(User.id))
    rows = [summarize(user, grouped[user.id]) for user in users]
    rows.sort(key=lambda row: row.employee.name.casefold(), reverse=sort == "name_desc")
    if sort in ("efficiency", "efficiency_asc"):
        direction = -1 if sort == "efficiency" else 1
        rows.sort(key=lambda row: (row.efficiency is None, direction * (row.efficiency or 0)))
    elif sort == "completed":
        rows.sort(key=lambda row: row.completed, reverse=True)
    return rows


@router.get("/employees", response_model=list[Summary])
def employees(sort: Sort = "name", query=Depends(tasks_in_period), db: Session = Depends(get_db)):
    return employee_summaries(db, query, sort)


@router.get("/employees.xlsx", description="Download employee summaries with a reporting period header.")
def export_employees(
    sort: Sort = "name", from_date: date | None = None, to_date: date | None = None,
    db: Session = Depends(get_db),
):
    query = tasks_in_period(from_date, to_date)
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Employee summaries"
    sheet.append(["Employee Efficiency Report"])
    sheet.merge_cells("A1:I1")
    sheet["A1"].font = Font(bold=True, size=16)
    sheet.row_dimensions[1].height = 24
    sheet.append(["From date", from_date or "No start limit"])
    sheet.append(["To date", to_date or "No end limit"])
    for row_number in (2, 3):
        sheet.cell(row_number, 1).font = Font(bold=True)
        sheet.cell(row_number, 2).number_format = "dd mmm yyyy"
    sheet.append(["Period is based on planned task end dates. Both selected dates are included."])
    sheet.merge_cells("A4:I4")
    sheet.append(["Employee", "Email", "Assigned", "Completed", "On time", "Late", "Pending", "Efficiency", "Rating out of 5"])
    header_row = sheet.max_row
    for cell in sheet[header_row]:
        cell.font = Font(bold=True)
    for row in employee_summaries(db, query, sort):
        sheet.append([
            row.employee.name, row.employee.email, row.assigned, row.completed, row.on_time, row.late,
            row.pending, row.efficiency / 100 if row.efficiency is not None else None, row.rating,
        ])
        sheet.cell(sheet.max_row, 1).data_type = "s"
        sheet.cell(sheet.max_row, 2).data_type = "s"
        sheet.cell(sheet.max_row, 8).number_format = "0.00%"
        sheet.cell(sheet.max_row, 9).number_format = "0.00"
    sheet.freeze_panes = f"C{header_row + 1}"
    sheet.auto_filter.ref = f"A{header_row}:I{sheet.max_row}"
    for column, width in zip("ABCDEFGHI", (28, 36, 13, 13, 13, 13, 13, 15, 18)):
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
