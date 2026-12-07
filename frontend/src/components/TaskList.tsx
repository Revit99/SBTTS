import { Badge, Button, HStack, Input, Table, TableContainer, Tbody, Td, Text, Th, Thead, Tr, chakra } from "@chakra-ui/react";
import type { Task, User } from "../types";

export function TaskList({ tasks, employees, busy, onEdit, onComplete }: {
  tasks: Task[];
  employees?: User[];
  busy?: boolean;
  onEdit?: (task: Task) => void;
  onComplete?: (task: Task, date: string) => Promise<void>;
}) {
  if (!tasks.length) return <Text p={5} color="gray.600">No tasks to show.</Text>;

  return <TableContainer>
    <Table size="sm">
      <Thead><Tr>
        <Th>Task</Th><Th>Project</Th><Th>Discipline / level</Th>
        {employees && <Th>Employee</Th>}
        <Th>Start</Th><Th>Due</Th><Th>Actual completion</Th><Th isNumeric>Efficiency</Th>
        {onEdit && <Th>Actions</Th>}
      </Tr></Thead>
      <Tbody>{tasks.map(task => <Tr key={task.id}>
        <Td whiteSpace="normal" minW="220px"><Text fontWeight="semibold">#{task.id}</Text>{task.description}</Td>
        <Td>{task.project}</Td>
        <Td whiteSpace="normal" minW="135px">{task.discipline} / {task.sub_discipline}<Text color="gray.600">{task.level}</Text></Td>
        {employees && <Td>{employees.find(employee => employee.id === task.employee_id)?.name ?? task.employee_id}</Td>}
        <Td>{task.start_date}</Td><Td>{task.end_date}</Td>
        <Td>{onComplete ? <chakra.form key={task.actual_completion_date ?? "pending"} onSubmit={event => {
          event.preventDefault();
          const date = String(new FormData(event.currentTarget).get("date"));
          void onComplete(task, date);
        }}><HStack>
          <Input size="sm" w="145px" name="date" aria-label={"Actual completion date for task " + task.id} type="date"
            min={task.start_date} defaultValue={task.actual_completion_date ?? ""} required />
          <Button size="sm" type="submit" isDisabled={busy}>Save</Button>
        </HStack></chakra.form> : task.actual_completion_date ?? <Badge>Pending</Badge>}</Td>
        <Td isNumeric>{task.efficiency === null ? "—" : task.efficiency + "%"}</Td>
        {onEdit && <Td><Button size="sm" onClick={() => onEdit(task)}>Edit</Button></Td>}
      </Tr>)}</Tbody>
    </Table>
  </TableContainer>;
}
