import { Badge, Button, HStack, Input, Table, TableContainer, Tbody, Td, Text, Th, Thead, Tr, chakra } from "@chakra-ui/react";
import type { Task, User } from "../types";

export function TaskList({ tasks, employees, busy, onEdit, onComplete, showDelay = false }: {
  tasks: Task[];
  employees?: User[];
  busy?: boolean;
  showDelay?: boolean;
  onEdit?: (task: Task) => void;
  onComplete?: (task: Task, date: string) => Promise<void>;
}) {
  if (!tasks.length) return <Text p={5} color="gray.600">No tasks to show.</Text>;

  return <TableContainer>
    <Table size="sm">
      <Thead><Tr>
        <Th>Task</Th><Th>Project / building</Th><Th>Discipline / level</Th>
        {employees && <Th>Employee</Th>}
        <Th>Start</Th><Th>Due</Th><Th>Actual completion</Th><Th isNumeric>Efficiency</Th>
        {showDelay && <Th>Delay reason</Th>}
        {onEdit && <Th>Actions</Th>}
      </Tr></Thead>
      <Tbody>{tasks.map(task => <Tr key={task.id}>
        <Td whiteSpace="normal" minW="180px"><Text fontWeight="semibold">#{task.id}</Text>
          {task.task_type && <Text>{task.task_type}{task.sheet_count !== null && ` · ${task.sheet_count} sheets`}</Text>}
          {task.description}</Td>
        <Td>{task.project}{task.building && <Text color="gray.600">{task.building}</Text>}</Td>
        <Td whiteSpace="normal" minW="135px">{task.discipline} / {task.sub_discipline}<Text color="gray.600">{task.level}</Text></Td>
        {employees && <Td>{employees.find(employee => employee.id === task.employee_id)?.name ?? task.employee_id}</Td>}
        <Td>{task.start_date}{task.start_session && <Text color="gray.600">{task.start_session}</Text>}</Td>
        <Td>{task.end_date}{task.end_session && <Text color="gray.600">{task.end_session}</Text>}</Td>
        <Td>{onComplete && !task.actual_completion_date ? <chakra.form onSubmit={event => {
          event.preventDefault();
          const date = String(new FormData(event.currentTarget).get("date"));
          void onComplete(task, date);
        }}><HStack>
          <Input size="sm" w="145px" name="date" aria-label={"Actual completion date for task " + task.id} type="date"
            min={task.start_date} required />
          <Button size="sm" type="submit" isDisabled={busy}>Save</Button>
        </HStack></chakra.form> : task.actual_completion_date ?? <Badge>Pending</Badge>}</Td>
        <Td isNumeric>{task.efficiency === null ? (task.actual_completion_date ? "Excluded" : "—") : task.efficiency + "%"}</Td>
        {showDelay && <Td whiteSpace="normal" minW="180px">
          {task.delay_reason ?? "—"}
          {task.delay_remark && <Text color="gray.600">{task.delay_remark}</Text>}
        </Td>}
        {onEdit && <Td><Button size="sm" onClick={() => onEdit(task)}>Edit</Button></Td>}
      </Tr>)}</Tbody>
    </Table>
  </TableContainer>;
}
