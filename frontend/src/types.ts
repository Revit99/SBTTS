export interface User {
  id: number;
  name: string;
  email: string;
  role: "admin" | "employee";
}

export interface Session {
  access_token: string;
  user: User;
}

export type WorkSession = "Forenoon" | "Afternoon";

export interface TaskInput {
  revised_workdays?: string[] | null;
  planned_workdays?: string[] | null;
  actual_workdays?: string[] | null;
  project: string;
  building: string | null;
  discipline: string;
  sub_discipline: string;
  level: string;
  description: string;
  start_date: string;
  start_session: string | null;
  end_date: string;
  end_session: string | null;
  task_type: string | null;
  sheet_count: number | null;
  delay_reason?: string | null;
  revised_target_date?: string | null;
  delay_remark?: string | null;
  actual_completion_date?: string | null;
  actual_completion_session?: WorkSession | null;
  employee_id: number;
}

export interface Task extends TaskInput {
  drawing_numbers: string[] | null;
  id: number;
  delay_reason: string | null;
  revised_target_date: string | null;
  revised_days: number | null;
  assigned_days: number;
  actual_days: number | null;
  delay_remark: string | null;
  actual_completion_date: string | null;
  actual_completion_session: WorkSession | null;
  efficiency: number | null;
}

export interface Summary {
  low_productivity: number;
  new_site_info: number;
  delayed_site_info: number;
  revised_site_info: number;
  acc_issue: number;
  internet_issue: number;
  sheet_creation: number;
  sheet_revision: number;
  modelling_assigned: number;
  modelling_taken: number;
  employee: User;
  assigned: number;
  completed: number;
  on_time: number;
  late: number;
  pending: number;
  efficiency: number | null;
  rating: number | null;
}

export interface EmployeeReport extends Summary {
  tasks: Task[];
}
