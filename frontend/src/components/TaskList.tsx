import { Badge, Button, HStack, Input, Select, Table, TableContainer, Tbody, Td, Text, Th, Thead, Tr, chakra } from "@chakra-ui/react";
import type { Task, User, WorkSession } from "../types";
import { isTaskDelayed } from "../services/taskSchedule";
import { useMemo, useState } from "react";
import { sortedTasks, type TaskColumn, type TaskSort } from "../services/taskSort";

export function TaskList({ tasks, employees, busy, onDrawings, onEdit, onEditDelay, onComplete, detail = false, showDelay = false }: {
  tasks: Task[];
  employees?: User[];
  busy?: boolean;
  detail?: boolean;
  showDelay?: boolean;
  onEdit?: (task: Task) => void;
  onEditDelay?: (task: Task) => void;
  onDrawings?: (task: Task, numbers: string[]) => Promise<void>;
  onComplete?: (task: Task, date: string, session: WorkSession) => Promise<void>;
}) {
  const [sort, setSort] = useState<TaskSort | null>(null);
  const rows = useMemo(() => sortedTasks(tasks, sort, employees), [tasks, sort, employees]);
  if (!tasks.length) return <Text p={5} color="gray.600">No tasks to show.</Text>;

  function header(column: TaskColumn, label: string) {
    const active = sort?.column === column;
    const direction = active ? (sort.descending ? "descending" : "ascending") : undefined;
    return <Th aria-sort={direction} isNumeric={column === "efficiency"} px={3}>
      <Button variant="ghost" size="sm" px={1} isDisabled={busy}
        onClick={() => setSort({ column, descending: active && !sort.descending })}>
        {label}<span aria-hidden="true">{active ? (sort.descending ? " ↓" : " ↑") : " ↕"}</span>
      </Button>
    </Th>;
  }

  return <TableContainer>
    <Table size="sm">
      <Thead><Tr>
        {header("id", "Task")}{showDelay && header("delay", "Delay reason")}
        {header("project", "Project / building")}{header("discipline", "Discipline / level")}
        {employees && header("employee", "Employee")}
        {header("start", detail ? "Initial Start Date" : "Start")}
        {header("due", detail ? "Initial Target Date" : "Due")}
        {showDelay && header("revised", "Revised Target Date")}
        {detail && header("assignedDays", "No. of Days Assigned")}
        {header("completion", "Actual completion")}
        {detail && header("actualDays", "No. of Actual Days")}
        {header("efficiency", "Efficiency")}
        {onEdit && <Th>Actions</Th>}
      </Tr></Thead>
      <Tbody>{rows.map(task => <Tr key={task.id}>
        <Td whiteSpace="normal" minW="180px"><Text fontWeight="semibold">#{task.id}</Text>
          {task.task_type && <Text>{task.task_type}{task.sheet_count !== null && ` · ${task.sheet_count} sheets`}</Text>}
          {onDrawings && task.sheet_count && !task.actual_completion_date ?
            <DrawingEditor task={task} count={task.sheet_count} save={onDrawings} busy={busy} />
            : task.drawing_numbers?.some(Boolean) && <details>
            <summary style={{ cursor: "pointer" }}>Drawing numbers</summary>
            {task.drawing_numbers.map((number, index) => <Text key={index}>Sheet {index + 1}: {number || "N/A"}</Text>)}
          </details>}
          {task.description}</Td>
        {showDelay && <Td whiteSpace="normal" minW="180px">
          {task.delay_reason && <Text>{task.delay_reason}</Text>}
          {task.delay_remark && <Text color="gray.600" whiteSpace="pre-wrap">{task.delay_remark}</Text>}
          {onEditDelay && isTaskDelayed(task.end_date, task.actual_completion_date) ? <Button size="xs" mt={1} isDisabled={busy} onClick={() => onEditDelay(task)}>
            {task.delay_reason || task.delay_remark ? "Edit delay" : "Record delay"}
          </Button> : !task.delay_reason && !task.delay_remark && "—"}
        </Td>}
        <Td>{task.project}{task.building && <Text color="gray.600">{task.building}</Text>}</Td>
        <Td whiteSpace="normal" minW="135px">{task.discipline} / {task.sub_discipline}<Text color="gray.600">{task.level}</Text></Td>
        {employees && <Td>{employees.find(employee => employee.id === task.employee_id)?.name ?? task.employee_id}</Td>}
        <Td>{task.start_date}{task.start_session && <Text color="gray.600">{task.start_session}</Text>}</Td>
        <Td>{task.end_date}{task.end_session && <Text color="gray.600">{task.end_session}</Text>}</Td>
        {showDelay && <Td>{task.revised_target_date ?? "N/A"}</Td>}
        {detail && <Td isNumeric>{task.assigned_days}</Td>}
        <Td>{onComplete && !task.actual_completion_date ? <chakra.form onSubmit={event => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const session = data.get("session");
          if (session === "Forenoon" || session === "Afternoon") {
            void onComplete(task, String(data.get("date")), session);
          }
        }}><HStack>
          <Input size="sm" w="145px" name="date" aria-label={"Actual completion date for task " + task.id} type="date"
            min={task.start_date} required />
          <Select size="sm" w="155px" name="session" aria-label={"Actual completion session for task " + task.id}
            placeholder="Select session" required>
            <option>Forenoon</option><option>Afternoon</option>
          </Select>
          <Button size="sm" type="submit" isDisabled={busy}>Save</Button>
        </HStack></chakra.form> : task.actual_completion_date ? <>
          {task.actual_completion_date}
          {task.actual_completion_session && <Text color="gray.600">{task.actual_completion_session}</Text>}
        </> : <Badge>Pending</Badge>}</Td>
        {detail && <Td isNumeric>{task.actual_days ?? "�"}</Td>}
        <Td isNumeric>{task.efficiency === null ? "—" : task.efficiency + "%"}</Td>
        {onEdit && <Td><Button size="sm" onClick={() => onEdit(task)}>Edit</Button></Td>}
      </Tr>)}</Tbody>
    </Table>
  </TableContainer>;
}

function DrawingEditor({ task, count, save, busy }: {
  task: Task; count: number; save: (task: Task, numbers: string[]) => Promise<void>; busy?: boolean;
}) {
  const [limit, setLimit] = useState(50);
  const [duplicate, setDuplicate] = useState("");
  return <details>
    <summary style={{ cursor: "pointer" }}>Enter drawing numbers ({task.drawing_numbers?.filter(Boolean).length ?? 0}/{count})</summary>
    <chakra.form minW="240px" onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const numbers = data.getAll("drawing").map(value => String(value).trim());
      const seen = new Map<string, number>();
      for (const [index, number] of numbers.entries()) {
        if (!number) continue;
        const key = number.toLowerCase();
        if (seen.has(key)) {
          setDuplicate(`Sheets ${seen.get(key)} and ${index + 1} have the same drawing number.`);
          return;
        }
        seen.set(key, index + 1);
      }
      setDuplicate("");
      void save(task, numbers);
    }}>
      {duplicate && <Text role="alert" color="red.600">{duplicate}</Text>}
      <chakra.div maxH="230px" overflowY="auto" p={1}>
        {Array.from({ length: Math.min(limit, count) }, (_, i) =>
          <chakra.label key={i} display="block" mb={2}>Sheet {i + 1}
            <Input name="drawing" size="sm" maxLength={120} placeholder="Drawing reference no."
              defaultValue={task.drawing_numbers?.[i] ?? ""} />
          </chakra.label>)}
      </chakra.div>
      {limit < count ? <Button size="sm" type="button" onClick={() => setLimit(limit + 50)}>Show more assigned sheets</Button> :
        <Button size="sm" type="submit" isLoading={busy} colorScheme="blue">Save drawing numbers</Button>}
    </chakra.form>
  </details>;
}
