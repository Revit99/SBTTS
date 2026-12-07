from .schemas import Summary, TaskView


def efficiency(task):
    if task.actual_completion_date is None:
        return None
    days_late = max(0, (task.actual_completion_date - task.end_date).days)
    return max(0, 100 - 4 * days_late)


def task_view(task):
    fields = {name: getattr(task, name) for name in TaskView.model_fields if name != "efficiency"}
    return TaskView(**fields, efficiency=efficiency(task))


def summarize(employee, tasks):
    completed = [task for task in tasks if task.actual_completion_date is not None]
    on_time = sum(task.actual_completion_date <= task.end_date for task in completed)
    average = sum(efficiency(task) for task in completed) / len(completed) if completed else None
    return Summary(
        employee=employee, assigned=len(tasks), completed=len(completed), on_time=on_time,
        late=len(completed) - on_time, pending=len(tasks) - len(completed),
        efficiency=round(average, 2) if average is not None else None,
        rating=round(average / 20, 2) if average is not None else None,
    )
