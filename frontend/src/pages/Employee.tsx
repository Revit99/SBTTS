import { Alert, AlertIcon, Box, Button, Heading, Spinner, Stack } from "@chakra-ui/react";
import { useCallback, useEffect, useState } from "react";
import { SummaryCards } from "../components/Summary";
import { TaskList } from "../components/TaskList";
import { api, errorMessage } from "../services/api";
import type { Summary, Task, WorkSession } from "../types";

export function Employee({ token }: { token: string }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setError("");
    try {
      const [newTasks, newSummary] = await Promise.all([
        api<Task[]>("/tasks", token), api<Summary>("/tasks/my-summary", token),
      ]);
      setTasks(newTasks);
      setSummary(newSummary);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function saveDrawings(task: Task, numbers: string[]) {
    setBusy(true);
    setError("");
    try {
      const updated = await api<Task>("/tasks/" + task.id + "/drawings", token, "PATCH", { drawing_numbers: numbers });
      setTasks(current => current.map(item => item.id === task.id ? updated : item));
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  async function saveCompletion(task: Task, date: string, session: WorkSession, days: string[]) {
    setBusy(true);
    setError("");
    try {
      const updated = await api<Task>("/tasks/" + task.id + "/completion", token, "PATCH", {
        actual_completion_date: date, actual_completion_session: session, actual_workdays: days,
      });
      setTasks(current => current.map(item => item.id === task.id ? updated : item));
      setSummary(await api<Summary>("/tasks/my-summary", token));
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return <Stack spacing={5}>
    <Heading size="lg">My tasks</Heading>
    {error && <Alert status="error"><AlertIcon />{error}<Button size="sm" ml={3} onClick={() => void refresh()}>Refresh</Button></Alert>}
    {loading ? <Spinner aria-label="Loading tasks" /> : <>
      {summary && <SummaryCards summary={summary} />}
      <Box bg="white" borderWidth="1px" borderRadius="lg"><TaskList tasks={tasks} busy={busy} onComplete={saveCompletion} onDrawings={saveDrawings} /></Box>
    </>}
  </Stack>;
}
