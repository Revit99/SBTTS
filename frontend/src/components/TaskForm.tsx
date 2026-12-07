import { Button, FormControl, FormLabel, Input, Select, SimpleGrid, Stack, Textarea, chakra } from "@chakra-ui/react";
import type { FormEvent } from "react";
import type { Task, TaskInput, User } from "../types";

const fields = [
  ["project", "Project"], ["discipline", "Discipline"], ["sub_discipline", "Sub-discipline"], ["level", "Level"],
] as const;

export function TaskForm({ task, employees, busy, onSave }: {
  task: Task | null; employees: User[]; busy: boolean; onSave: (input: TaskInput) => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (field: string) => String(data.get(field) ?? "");
    onSave({
      project: value("project"), discipline: value("discipline"), sub_discipline: value("sub_discipline"),
      level: value("level"), description: value("description"), start_date: value("start_date"),
      end_date: value("end_date"), employee_id: task?.actual_completion_date ? task.employee_id : Number(value("employee_id")),
    });
  }

  return <chakra.form onSubmit={submit}><Stack spacing={4}>
    <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={4}>
      {fields.map(([field, label]) => <FormControl isRequired key={field}>
        <FormLabel>{label}</FormLabel><Input name={field} defaultValue={task?.[field]} maxLength={120} />
      </FormControl>)}
      <FormControl isRequired><FormLabel>Start date</FormLabel><Input name="start_date" type="date" defaultValue={task?.start_date} /></FormControl>
      <FormControl isRequired><FormLabel>End date</FormLabel><Input name="end_date" type="date" defaultValue={task?.end_date} /></FormControl>
    </SimpleGrid>
    <FormControl isRequired isDisabled={Boolean(task?.actual_completion_date)}>
      <FormLabel>Assign employee</FormLabel>
      <Select name="employee_id" placeholder="Select employee" defaultValue={task?.employee_id}>
        {employees.map(employee => <option key={employee.id} value={employee.id}>{employee.name} ({employee.email})</option>)}
      </Select>
    </FormControl>
    <FormControl isRequired><FormLabel>Task description</FormLabel><Textarea name="description" defaultValue={task?.description} maxLength={4000} /></FormControl>
    <Button type="submit" colorScheme="blue" isLoading={busy}>{task ? "Save task" : "Create task"}</Button>
  </Stack></chakra.form>;
}
