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

export interface TaskInput {
  project: string;
  discipline: string;
  sub_discipline: string;
  level: string;
  description: string;
  start_date: string;
  end_date: string;
  employee_id: number;
}

export interface Task extends TaskInput {
  id: number;
  actual_completion_date: string | null;
  efficiency: number | null;
}

export interface Summary {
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
