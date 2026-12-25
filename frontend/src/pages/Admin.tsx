import {
  Alert, AlertIcon, Box, Button, Flex, FormControl, FormLabel, Heading, Input, Modal, ModalBody, ModalCloseButton,
  ModalContent, ModalHeader, ModalOverlay, Spinner, Stack, Tab, TabList, TabPanel, TabPanels, Tabs, Text, chakra,
} from "@chakra-ui/react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { SummaryCards, SummaryTable, type SummaryColumn } from "../components/Summary";
import { SheetTracking } from "../components/SheetTracking";
import { DelayFields, delayFields } from "../components/DelayFields";
import { TaskForm } from "../components/TaskForm";
import { TaskList } from "../components/TaskList";
import { api, downloadEmployeeSummaries, errorMessage } from "../services/api";
import type { EmployeeReport, Summary, Task, TaskInput } from "../types";

type Dialog = { type: "task"; task: Task | null } | { type: "employee" } | { type: "delay"; task: Task };

export function Admin({ token }: { token: string }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [summaries, setSummaries] = useState<Summary[]>([]);
  const [report, setReport] = useState<EmployeeReport | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [error, setError] = useState("");
  const [dialogError, setDialogError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);
  const [query, setQuery] = useState("");
  const sort = new URLSearchParams(query).get("sort") ?? "name:asc";

  const refresh = useCallback(async (filters = "") => {
    const [newTasks, newSummaries] = await Promise.all([
      api<Task[]>("/tasks", token), api<Summary[]>("/reports/employees" + filters, token),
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
      await refresh(query);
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
    setReportBusy(true);
    try {
      setReport(await api<EmployeeReport>("/reports/employees/" + id + query, token));
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setReportBusy(false);
    }
  }

  async function filterReports(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [name, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string" && value) params.set(name, value);
    }
    params.set("sort", sort);
    await loadReports(params);
  }

  async function sortReports(column: SummaryColumn) {
    const params = new URLSearchParams(query);
    params.set("sort", column + (sort === column + ":asc" ? ":desc" : ":asc"));
    await loadReports(params);
  }

  async function loadReports(params: URLSearchParams) {
    const next = "?" + params.toString();
    setError("");
    setReportBusy(true);
    try {
      const [rows, detail] = await Promise.all([
        api<Summary[]>("/reports/employees" + next, token),
        report ? api<EmployeeReport>("/reports/employees/" + report.employee.id + next, token) : null,
      ]);
      setSummaries(rows);
      setReport(detail);
      setQuery(next);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setReportBusy(false);
    }
  }

  async function exportReports() {
    setError("");
    setReportBusy(true);
    try {
      await downloadEmployeeSummaries(query, token);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setReportBusy(false);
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

  function saveDelay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (dialog?.type !== "delay") return;
    void save("/tasks/" + dialog.task.id + "/delay", "PATCH", delayFields(new FormData(event.currentTarget)));
  }

  const employees = summaries.map(summary => summary.employee);
  return <Stack spacing={5}>
    <Flex justify="space-between" wrap="wrap" gap={3}>
      <Heading size="lg">Admin workspace</Heading>
      <Flex gap={2} wrap="wrap">
        <Button variant="outline" isDisabled={reportBusy || busy} onClick={() => open({ type: "employee" })}>Add employee</Button>
        <Button colorScheme="blue" isDisabled={!employees.length || reportBusy || busy} onClick={() => open({ type: "task", task: null })}>Create task</Button>
      </Flex>
    </Flex>
    {error && !dialog && <Alert status="error"><AlertIcon />{error}<Button size="sm" ml={3} onClick={() => {
      setError("");
      void refresh(query).catch(failure => setError(errorMessage(failure)));
    }}>Refresh</Button></Alert>}
    {loading ? <Spinner aria-label="Loading workspace" /> : <Tabs colorScheme="blue">
      <TabList overflowX="auto"><Tab flexShrink={0}>Tasks</Tab><Tab flexShrink={0}>Employee summaries</Tab><Tab flexShrink={0}>Sheet tracking</Tab></TabList>
      <TabPanels>
        <TabPanel px={0}><Box bg="white" borderWidth="1px" borderRadius="lg">
          <TaskList tasks={tasks} employees={employees} showDelay busy={reportBusy || busy}
            onEditDelay={task => open({ type: "delay", task })} onEdit={task => {
            if (!reportBusy && !busy) open({ type: "task", task });
          }} />
        </Box></TabPanel>
        <TabPanel px={0}><Stack spacing={4}>
          <chakra.form onSubmit={filterReports}>
            <Flex gap={3} align="end" wrap="wrap">
              <FormControl w="auto"><FormLabel>From date</FormLabel><Input type="date" name="from_date" bg="white" /></FormControl>
              <FormControl w="auto"><FormLabel>To date</FormLabel><Input type="date" name="to_date" bg="white" /></FormControl>
              <Button type="submit" colorScheme="blue" isDisabled={reportBusy || busy}>Apply</Button>
              <Button onClick={() => void exportReports()} isDisabled={reportBusy || busy}>Export summaries to Excel</Button>
            </Flex>
          </chakra.form>
          <Text fontSize="sm" color="gray.600">The period uses planned end dates and includes both selected dates.</Text>
          {report ? <Stack spacing={4}>
            <Flex align="center" gap={4} wrap="wrap">
              <Button size="sm" isDisabled={reportBusy || busy} onClick={() => setReport(null)}>All employees</Button>
              <Heading size="md">{report.employee.name}</Heading>
            </Flex>
            <SummaryCards summary={report} />
            <Box bg="white" borderWidth="1px" borderRadius="lg"><TaskList tasks={report.tasks} detail showDelay /></Box>
          </Stack> : <Box bg="white" borderWidth="1px" borderRadius="lg">
            <SummaryTable summaries={summaries} busy={reportBusy || busy} sort={sort}
              onSort={column => void sortReports(column)} onSelect={id => void showReport(id)} />
          </Box>}
        </Stack></TabPanel>
        <TabPanel px={0}><SheetTracking tasks={tasks} employees={employees} busy={busy || reportBusy}
          onRefresh={() => {
            setReportBusy(true);
            setError("");
            void refresh(query).catch(failure => setError(errorMessage(failure))).finally(() => setReportBusy(false));
          }} /></TabPanel>
      </TabPanels>
    </Tabs>}
    <Modal isOpen={dialog !== null} onClose={() => !busy && setDialog(null)} size="xl" scrollBehavior="inside">
      <ModalOverlay /><ModalContent>
        <ModalHeader>{dialog?.type === "employee" ? "Add employee" : dialog?.type === "delay" ?
          "Delay details for task #" + dialog.task.id : dialog?.task ? "Edit task" : "Create task"}</ModalHeader>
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
          {dialog?.type === "delay" && <chakra.form onSubmit={saveDelay}><Stack spacing={4}>
            <DelayFields task={dialog.task} />
            <Button type="submit" colorScheme="blue" isLoading={busy}>Save delay</Button>
          </Stack></chakra.form>}
        </ModalBody>
      </ModalContent>
    </Modal>
  </Stack>;
}
