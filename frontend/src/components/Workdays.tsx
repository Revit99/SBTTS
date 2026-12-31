import { Box, Button, Checkbox, FormControl, FormLabel, Input, Select, SimpleGrid, Stack, Text, chakra } from "@chakra-ui/react";
import { useMemo, useState } from "react";
import type { Task, WorkSession } from "../types";

const label = new Intl.DateTimeFormat("en-GB", {
  weekday: "short", day: "2-digit", month: "short", year: "numeric", timeZone: "UTC",
});

function calendar(start: string, end: string) {
  const days = [];
  const cursor = new Date(start);
  const last = new Date(end);
  while (cursor <= last) {
    days.push({ iso: cursor.toISOString().slice(0, 10), weekday: cursor.getUTCDay(), label: label.format(cursor) });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

export function Workdays({ start, end, name, saved, employee = false, onChange }: {
  start: string; end: string; name: string; saved?: string[] | null;
  employee?: boolean; onChange?: () => void;
}) {
  const days = useMemo(() => calendar(start, end), [start, end]);
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const selected = useMemo(() => new Set(saved), [saved]);
  if (!days.length) return null;
  return <Box whiteSpace="normal">
    <Text fontWeight="semibold">{employee ? "Days I worked" : name === "planned_workdays" ? "Planned working days" : name === "revised_workdays" ? "Revised working days" : "Actual working days"}</Text>
    <Text fontSize="sm" mb={2} color="gray.600">Tick working Saturdays. Leave holidays and days off unchecked.</Text>
    <Stack maxH="220px" overflowY="auto" spacing={1} p={1}>
      {days.map(day => {
        const initial = employee ? false : saved ? selected.has(day.iso) : day.weekday !== 6;
        return <Checkbox key={day.iso} name={name} value={day.iso} isDisabled={day.weekday === 0}
          isChecked={day.weekday !== 0 && (overrides[day.iso] ?? initial)}
          onChange={event => {
            setOverrides({ ...overrides, [day.iso]: event.target.checked });
            onChange?.();
          }}>{day.label}</Checkbox>;
      })}
    </Stack>
  </Box>;
}

export function CompletionForm({ task, busy, save }: {
  task: Task; busy?: boolean; save: (task: Task, date: string, session: WorkSession, days: string[]) => Promise<void>;
}) {
  const [date, setDate] = useState("");
  const [session, setSession] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [hasDays, setHasDays] = useState(false);
  return <chakra.form w="310px" onChange={event => {
    const form = event.currentTarget;
    setHasDays(Boolean(form.querySelector('input[name="actual_workdays"]:checked')));
  }} onSubmit={event => {
    event.preventDefault();
    const days = new FormData(event.currentTarget).getAll("actual_workdays").map(String);
    if (days.length && confirmed && (session === "Forenoon" || session === "Afternoon")) {
      void save(task, date, session, days);
    }
  }}><Stack spacing={3}>
    <SimpleGrid columns={2} spacing={2}>
      <FormControl isRequired><FormLabel fontSize="sm">Completion date</FormLabel>
        <Input size="sm" type="date" min={task.start_date} value={date} onChange={event => {
          setDate(event.target.value);
          setConfirmed(false);
          setHasDays(false);
        }} />
      </FormControl>
      <FormControl isRequired><FormLabel fontSize="sm">Session</FormLabel>
        <Select size="sm" placeholder="Select session" value={session} onChange={event => {
          setSession(event.target.value);
          setConfirmed(false);
        }}><option>Forenoon</option><option>Afternoon</option></Select>
      </FormControl>
    </SimpleGrid>
    {date && date >= task.start_date && <>
      <Workdays key={date} start={task.start_date} end={date} name="actual_workdays" employee onChange={() => setConfirmed(false)} />
      <Checkbox isChecked={confirmed} isDisabled={!hasDays} onChange={event => setConfirmed(event.target.checked)}>
        I confirm the days worked
      </Checkbox>
    </>}
    <Button size="sm" colorScheme="blue" type="submit" isDisabled={busy || !date || !session || !hasDays || !confirmed}>End task</Button>
  </Stack></chakra.form>;
}
