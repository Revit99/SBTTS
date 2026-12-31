import { Button, Checkbox, Flex, Input, Table, TableContainer, Tbody, Td, Text, Th, Thead, Tr } from "@chakra-ui/react";
import { useMemo, useState } from "react";
import type { Task, User } from "../types";

export function groupSheets(tasks: Task[], employees: User[]) {
  const names = new Map(employees.map(employee => [employee.id, employee.name]));
  const groups = new Map<string, { project: string; number: string; workers: Map<number, string>; ids: Set<number>; assigned: number; actual: number | null }>();
  for (const task of tasks) {
    if (!task.sheet_count) continue;
    for (const raw of task.drawing_numbers ?? []) {
      const number = raw.trim();
      if (!number) continue;
      const key = JSON.stringify([task.project.trim().toLowerCase(), number.toLowerCase()]);
      let group = groups.get(key);
      if (!group) {
        group = { project: task.project, number, workers: new Map(), ids: new Set(), assigned: 0, actual: null };
        groups.set(key, group);
      }
      group.workers.set(task.employee_id, names.get(task.employee_id) ?? "Employee #" + task.employee_id);
      if (group.ids.has(task.id)) continue;
      group.ids.add(task.id);
      // Open tasks may have only some drawing numbers saved.
      group.assigned += task.assigned_days / task.sheet_count;
      if (task.actual_days != null) {
        group.actual = (group.actual ?? 0) + task.actual_days / task.sheet_count;
      }
    }
  }
  return [...groups.values()].sort((a, b) => b.workers.size - a.workers.size ||
    a.number.localeCompare(b.number, "en", { numeric: true }));
}

export function SheetTracking({ tasks, employees, busy, onRefresh }: {
  tasks: Task[]; employees: User[]; busy: boolean; onRefresh: () => void;
}) {
  const [search, setSearch] = useState("");
  const [shared, setShared] = useState(false);
  const groups = useMemo(() => groupSheets(tasks, employees), [tasks, employees]);
  const rows = groups.filter(row => (!shared || row.workers.size > 1) &&
    row.number.toLowerCase().includes(search.trim().toLowerCase()));
  return <>
    <Flex gap={4} wrap="wrap" align="center" mb={4}>
      <Input maxW="330px" bg="white" aria-label="Search drawing number" placeholder="Search drawing number"
        value={search} onChange={event => setSearch(event.target.value)} />
      <Checkbox isChecked={shared} onChange={event => setShared(event.target.checked)}>Shared sheets only</Checkbox>
      <Button isLoading={busy} onClick={onRefresh}>Refresh</Button>
    </Flex>
    <Text mb={3} fontSize="sm">Each employee counts once per project and drawing. Days are split equally by assigned sheet count. Actual days include completed tasks only.</Text>
    {!rows.length ? <Text>No matching sheets.</Text> : <TableContainer bg="white" borderWidth="1px" borderRadius="lg">
      <Table size="sm"><Thead><Tr>
        <Th>Drawing number</Th><Th>Project</Th><Th isNumeric>Employee count</Th><Th>Employees</Th><Th>Tasks</Th>
        <Th isNumeric>Total days assigned</Th><Th isNumeric>Actual days taken</Th>
      </Tr></Thead><Tbody>{rows.map(row => <Tr key={JSON.stringify([row.project, row.number])}>
        <Td fontWeight="semibold">{row.number}</Td><Td>{row.project}</Td><Td isNumeric>{row.workers.size}</Td>
        <Td whiteSpace="normal">{[...row.workers.values()].join(", ")}</Td>
        <Td whiteSpace="normal">{[...row.ids].map(id => "#" + id).join(", ")}</Td>
        <Td isNumeric>{row.assigned.toFixed(2)}</Td>
        <Td isNumeric>{row.actual?.toFixed(2) ?? "—"}</Td>
      </Tr>)}</Tbody></Table>
    </TableContainer>}
  </>;
}
