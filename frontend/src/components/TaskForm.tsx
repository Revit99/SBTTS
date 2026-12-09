import { Button, FormControl, FormLabel, Input, Select, SimpleGrid, Stack, Textarea, chakra } from "@chakra-ui/react";
import { useState, type FormEvent } from "react";
import type { Task, TaskInput, User } from "../types";

const fields = [
  ["project", "Project"], ["building", "Building name"], ["discipline", "Discipline"],
  ["sub_discipline", "Sub-discipline"], ["level", "Level"],
] as const;
const taskTypes = ["Modelling", "Sheet creation", "Sheet revision"];
const delayReasons = [
  "New information from site", "Delayed information from site", "Revised information from site",
  "Less productivity by the resource", "ACC issue", "Internet issue",
];

export function TaskForm({ task, employees, busy, onSave }: {
  task: Task | null; employees: User[]; busy: boolean; onSave: (input: TaskInput) => void;
}) {
  const [type, setType] = useState(task?.task_type ?? "");
  const [endDate, setEndDate] = useState(task?.end_date ?? "");
  const [completion, setCompletion] = useState(task?.actual_completion_date ?? "");
  const needsSheets = type === "Sheet creation" || type === "Sheet revision";
  const today = new Date();
  const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  const showDelay = Boolean(endDate && (completion || localDate) > endDate || task?.delay_reason || task?.delay_remark);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (field: string) => String(data.get(field) ?? "");
    onSave({
      project: value("project"), building: value("building") || null,
      discipline: value("discipline"), sub_discipline: value("sub_discipline"),
      level: value("level"), description: value("description"), start_date: value("start_date"),
      end_date: value("end_date"), employee_id: task?.actual_completion_date ? task.employee_id : Number(value("employee_id")),
      start_session: value("start_session") || null, end_session: value("end_session") || null,
      task_type: type || null, sheet_count: needsSheets ? Number(value("sheet_count")) : null,
      delay_reason: value("delay_reason") || null, delay_remark: value("delay_remark") || null,
      ...(task?.actual_completion_date ? { actual_completion_date: completion } : {}),
    });
  }

  return <chakra.form onSubmit={submit}><Stack spacing={4}>
    <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={4}>
      {fields.map(([field, label]) => <FormControl isRequired={field !== "building"} key={field}>
        <FormLabel>{label}</FormLabel><Input name={field} defaultValue={task?.[field] ?? ""} maxLength={120} />
      </FormControl>)}
      <FormControl isRequired isDisabled={Boolean(task?.actual_completion_date)}>
        <FormLabel>Assign employee</FormLabel>
        <Select name="employee_id" placeholder="Select employee" defaultValue={task?.employee_id}>
          {employees.map(employee => <option key={employee.id} value={employee.id}>{employee.name} ({employee.email})</option>)}
        </Select>
      </FormControl>
    </SimpleGrid>
    <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={4}>
      <FormControl isRequired={!task}><FormLabel>Task type</FormLabel>
        <Select name="task_type" placeholder="Select task type" value={type} onChange={event => setType(event.target.value)}>
          {taskTypes.map(option => <option key={option}>{option}</option>)}
        </Select>
      </FormControl>
      <FormControl isDisabled={!needsSheets} isRequired={needsSheets}><FormLabel>Number of sheets</FormLabel>
        <Input name="sheet_count" type="number" min={1} max={2147483647} step={1}
          key={type} defaultValue={needsSheets ? task?.sheet_count ?? "" : ""} />
      </FormControl>
    </SimpleGrid>
    <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={4}>
      {(["start", "end"] as const).map(part => <Stack key={part}>
        <FormControl isRequired>
          <FormLabel>{part === "start" ? "Start date" : "End date"}</FormLabel>
          {part === "start" ? <Input name="start_date" type="date" defaultValue={task?.start_date} /> :
            <Input name="end_date" type="date" value={endDate} onChange={event => setEndDate(event.target.value)} />}
        </FormControl>
        <FormControl isRequired={!task}>
          <FormLabel>{part === "start" ? "Start session" : "End session"}</FormLabel>
          <Select name={part + "_session"} placeholder="Select session" defaultValue={task?.[`${part}_session`] ?? ""}>
            <option>Forenoon</option><option>Afternoon</option>
          </Select>
        </FormControl>
      </Stack>)}
    </SimpleGrid>
    <FormControl><FormLabel>Task description</FormLabel><Textarea name="description" defaultValue={task?.description} maxLength={4000} /></FormControl>
    {task?.actual_completion_date && <FormControl isRequired>
      <FormLabel>Actual completion date</FormLabel>
      <Input type="date" value={completion} onChange={event => setCompletion(event.target.value)} />
    </FormControl>}
    {showDelay && <>
      <FormControl><FormLabel>Delay reason</FormLabel>
        <Select name="delay_reason" placeholder="Select delay reason" defaultValue={task?.delay_reason ?? ""}>
          {delayReasons.map(reason => <option key={reason}>{reason}</option>)}
        </Select>
      </FormControl>
      <FormControl><FormLabel>Delay remarks</FormLabel>
        <Textarea name="delay_remark" defaultValue={task?.delay_remark ?? ""} maxLength={4000} />
      </FormControl>
    </>}
    <Button type="submit" colorScheme="blue" isLoading={busy}>{task ? "Save task" : "Create task"}</Button>
  </Stack></chakra.form>;
}
