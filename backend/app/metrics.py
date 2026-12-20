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
    return Summary(
        employee=employee, assigned=len(tasks), completed=len(completed), on_time=on_time,
        late=len(completed) - on_time, pending=len(tasks) - len(completed),
        efficiency=round(average, 2) if average is not None else None,
        rating=round(average / 20, 2) if average is not None else None,
    )
