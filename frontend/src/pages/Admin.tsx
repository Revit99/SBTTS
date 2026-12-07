import {
  Alert, AlertIcon, Box, Button, Flex, FormControl, FormLabel, Heading, Input, Modal, ModalBody, ModalCloseButton,
  ModalContent, ModalHeader, ModalOverlay, Spinner, Stack, Tab, TabList, TabPanel, TabPanels, Tabs, chakra,
} from "@chakra-ui/react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { SummaryCards, SummaryTable } from "../components/Summary";
import { TaskForm } from "../components/TaskForm";
import { TaskList } from "../components/TaskList";
import { api, errorMessage } from "../services/api";
import type { EmployeeReport, Summary, Task, TaskInput } from "../types";

type Dialog = { type: "task"; task: Task | null } | { type: "employee" };

export function Admin({ token }: { token: string }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [summaries, setSummaries] = useState<Summary[]>([]);
  const [report, setReport] = useState<EmployeeReport | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [error, setError] = useState("");
  const [dialogError, setDialogError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const [newTasks, newSummaries] = await Promise.all([
      api<Task[]>("/tasks", token), api<Summary[]>("/reports/employees", token),
    ]);
    setTasks(newTasks);
    setSummaries(newSummaries);
  }, [token]);

  useEffect(() => {
    refresh().catch(failure => setError(errorMessage(failure))).finally(() => setLoading(false));
  }, [refresh]);

  function open(next: Dialog) {
    setDialogError("");
    setDialog(next);
  }

  async function save(path: string, method: string, fields: unknown) {
    setBusy(true);
    setError("");
    setDialogError("");
    try {
      await api(path, token, method, fields);
      setDialog(null);
      await refresh();
      if (report) await showReport(report.employee.id);
    } catch (failure) {
      const message = errorMessage(failure);
      setDialogError(message);
      setError(message);
    } finally {
      setBusy(false);
    }
  }

  async function showReport(id: number) {
    setError("");
    try {
      setReport(await api<EmployeeReport>("/reports/employees/" + id, token));
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }

  function addEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save("/auth/employees", "POST", Object.fromEntries(new FormData(event.currentTarget)));
  }

  function saveTask(input: TaskInput) {
    if (dialog?.type !== "task") return;
    void save(dialog.task ? "/tasks/" + dialog.task.id : "/tasks", dialog.task ? "PUT" : "POST", input);
  }

  const employees = summaries.map(summary => summary.employee);
  return <Stack spacing={5}>
    <Flex justify="space-between" wrap="wrap" gap={3}>
      <Heading size="lg">Admin workspace</Heading>
      <Flex gap={2} wrap="wrap">
        <Button variant="outline" onClick={() => open({ type: "employee" })}>Add employee</Button>
        <Button colorScheme="blue" isDisabled={!employees.length} onClick={() => open({ type: "task", task: null })}>Create task</Button>
      </Flex>
    </Flex>
    {error && !dialog && <Alert status="error"><AlertIcon />{error}<Button size="sm" ml={3} onClick={() => {
      setError("");
      void refresh().catch(failure => setError(errorMessage(failure)));
    }}>Refresh</Button></Alert>}
    {loading ? <Spinner aria-label="Loading workspace" /> : <Tabs colorScheme="blue">
      <TabList><Tab>Tasks</Tab><Tab>Employee summaries</Tab></TabList>
      <TabPanels>
        <TabPanel px={0}><Box bg="white" borderWidth="1px" borderRadius="lg">
          <TaskList tasks={tasks} employees={employees} onEdit={task => open({ type: "task", task })} />
        </Box></TabPanel>
        <TabPanel px={0}>
          {report ? <Stack spacing={4}>
            <Flex align="center" gap={4} wrap="wrap">
              <Button size="sm" onClick={() => setReport(null)}>All employees</Button>
              <Heading size="md">{report.employee.name}</Heading>
            </Flex>
            <SummaryCards summary={report} />
            <Box bg="white" borderWidth="1px" borderRadius="lg"><TaskList tasks={report.tasks} /></Box>
          </Stack> : <Box bg="white" borderWidth="1px" borderRadius="lg">
            <SummaryTable summaries={summaries} onSelect={id => void showReport(id)} />
          </Box>}
        </TabPanel>
      </TabPanels>
    </Tabs>}
    <Modal isOpen={dialog !== null} onClose={() => !busy && setDialog(null)} size="xl" scrollBehavior="inside">
      <ModalOverlay /><ModalContent>
        <ModalHeader>{dialog?.type === "employee" ? "Add employee" : dialog?.task ? "Edit task" : "Create task"}</ModalHeader>
        <ModalCloseButton isDisabled={busy} />
        <ModalBody pb={6}>
          {dialogError && <Alert status="error" mb={4}><AlertIcon />{dialogError}</Alert>}
          {dialog?.type === "employee" && <chakra.form onSubmit={addEmployee}><Stack spacing={4}>
            <FormControl isRequired><FormLabel>Name</FormLabel><Input name="name" maxLength={120} /></FormControl>
            <FormControl isRequired><FormLabel>Email</FormLabel><Input name="email" type="email" /></FormControl>
            <FormControl isRequired><FormLabel>Initial password</FormLabel><Input name="password" type="password" minLength={8} autoComplete="new-password" /></FormControl>
            <Button colorScheme="blue" type="submit" isLoading={busy}>Create employee</Button>
          </Stack></chakra.form>}
          {dialog?.type === "task" && <TaskForm key={dialog.task?.id ?? "new"} task={dialog.task} employees={employees} busy={busy} onSave={saveTask} />}
        </ModalBody>
      </ModalContent>
    </Modal>
  </Stack>;
}
