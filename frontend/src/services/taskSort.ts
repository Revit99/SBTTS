import type { Task, User } from "../types";

export type TaskColumn = "id" | "delay" | "project" | "discipline" | "employee" | "start" | "due" | "completion" | "revised" | "revisedDays" | "assignedDays" | "actualDays" | "efficiency";
export type TaskSort = { column: TaskColumn; descending: boolean };

const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

export function sortedTasks(tasks: Task[], sort: TaskSort | null, employees?: User[]) {
  if (!sort) return tasks;
  const { column, descending } = sort;
  const names = new Map(employees?.map(user => [user.id, user.name]));
  function value(task: Task) {
    switch (column) {
      case "revised": return task.revised_target_date;
      case "revisedDays": return task.revised_days;
      case "assignedDays": return task.assigned_days;
      case "actualDays": return task.actual_days;
      case "id": return task.id;
      case "delay": return task.delay_reason || task.delay_remark || null;
      case "project": return [task.project, task.building].join("\n");
      case "discipline": return [task.discipline, task.sub_discipline, task.level].join("\n");
      case "employee": return names.get(task.employee_id) ?? String(task.employee_id);
      case "start": return task.start_date + (task.start_session === "Afternoon" ? "2" : "1");
      case "due": return task.end_date + (task.end_session === "Afternoon" ? "2" : "1");
      case "completion": return task.actual_completion_date && task.actual_completion_date +
        (task.actual_completion_session === "Afternoon" ? "2" : "1");
      case "efficiency": return task.efficiency;
    }
  }
  return [...tasks].sort((left, right) => {
    const a = value(left);
    const b = value(right);
    if (a === null || b === null) return Number(a === null) - Number(b === null);
    const comparison = typeof a === "number" && typeof b === "number" ? a - b : collator.compare(String(a), String(b));
    return descending ? -comparison : comparison;
  });
}
