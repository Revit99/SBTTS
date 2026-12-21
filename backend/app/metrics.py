from collections import Counter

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
    fields = {name: getattr(task, name) for name in TaskView.model_fields if name != "efficiency"}
    if not admin:
        fields["delay_remark"] = None
    score = efficiency(task)
    return TaskView(**fields, efficiency=round(score, 2) if score is not None else None)


def summarize(employee, tasks):
    completed = [task for task in tasks if task.actual_completion_date is not None]
    on_time = sum(task.actual_completion_date <= task.end_date for task in completed)
    scores = [score for task in completed if (score := efficiency(task)) is not None]
    average = sum(scores) / len(scores) if scores else None
    delays = Counter(task.delay_reason for task in tasks)
    sheets = Counter()
    for task in tasks:
        sheets[task.task_type] += task.sheet_count or 0
    return Summary(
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
