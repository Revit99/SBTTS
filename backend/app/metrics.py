from collections import Counter
from datetime import date

from .schemas import Summary, TaskView


def efficiency(task):
    if task.actual_completion_date is None:
        return None
    if task.actual_completion_date <= task.end_date:
        return 100.0
    if task.delay_reason and task.delay_reason != "Less productivity by the resource":
        return 100.0
    planned = (task.end_date - task.start_date).days + 1
    actual = (task.actual_completion_date - task.start_date).days + 1
    return 100 * planned / actual


def task_view(task, *, admin=False):
    fields = {name: getattr(task, name) for name in TaskView.model_fields if name not in ("efficiency", "assigned_days", "actual_days", "revised_days")}
    if not admin:
        fields["delay_remark"] = None
    score = efficiency(task)
    return TaskView(
        **fields, efficiency=round(score, 2) if score is not None else None,
        assigned_days=working_days(task, task.end_date, task.end_session),
        revised_days=working_days(task, task.revised_target_date, None, revised=True) if task.revised_target_date else None,
        actual_days=working_days(task, task.actual_completion_date, task.actual_completion_session, actual=True)
        if task.actual_completion_date else None,
    )


def working_days(task, end, session, *, actual=False, revised=False):
    selected = task.actual_workdays if actual else task.planned_workdays
    if revised and task.revised_workdays is not None:
        selected = task.revised_workdays
    # Fall back to the original weekday calculation for historical records.
    if selected is not None:
        dates = {date.fromisoformat(item) for item in selected}
        days = sum(task.start_date <= day <= end for day in dates)
        if revised and task.revised_workdays is None and end > task.end_date:
            days += weekday_count(task.end_date, end) - int(task.end_date.weekday() < 5)
        if task.start_date in dates and task.start_session == "Afternoon":
            days -= 0.5
        if end in dates and session == "Forenoon":
            days -= 0.5
        return max(0, days)
    days = weekday_count(task.start_date, end)
    if task.start_date.weekday() < 5 and task.start_session == "Afternoon":
        days -= 0.5
    if end.weekday() < 5 and session == "Forenoon":
        days -= 0.5
    return max(0, days)


def weekday_count(start, end):
    weeks, extra = divmod((end - start).days + 1, 7)
    return weeks * 5 + sum((start.weekday() + i) % 7 < 5 for i in range(extra))


def summarize(employee, tasks):
    completed = [task for task in tasks if task.actual_completion_date is not None]
    on_time = sum(task.actual_completion_date <= task.end_date for task in completed)
    scores = [score for task in completed if (score := efficiency(task)) is not None]
    average = sum(scores) / len(scores) if scores else None
    delays = Counter(task.delay_reason for task in tasks)
    sheets = Counter()
    for task in tasks:
        sheets[task.task_type] += task.sheet_count or 0
    modelling = [task for task in tasks if task.task_type == "Modelling"]
    return Summary(
        modelling_assigned=sum(working_days(t, t.end_date, t.end_session) for t in modelling),
        modelling_taken=sum(
            working_days(t, t.actual_completion_date, t.actual_completion_session, actual=True)
            for t in modelling if t.actual_completion_date is not None
        ),
        employee=employee, assigned=len(tasks), completed=len(completed), on_time=on_time,
        late=len(completed) - on_time, pending=len(tasks) - len(completed),
        efficiency=round(average, 2) if average is not None else None,
        rating=round(average / 20, 2) if average is not None else None,
        low_productivity=delays["Less productivity by the resource"],
        new_site_info=delays["New information from site"],
        delayed_site_info=delays["Delayed information from site"],
        revised_site_info=delays["Revised information from site"],
        acc_issue=delays["ACC issue"],
        internet_issue=delays["Internet issue"],
        sheet_creation=sheets["Sheet creation"],
        sheet_revision=sheets["Sheet revision"],
    )
