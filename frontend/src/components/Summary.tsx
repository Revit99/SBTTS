import { Badge, Box, Button, SimpleGrid, Table, TableContainer, Tbody, Td, Text, Th, Thead, Tr } from "@chakra-ui/react";
import type { Summary as SummaryData } from "../types";

function rating(value: number | null) {
  return value === null ? "—" : value.toFixed(2) + " / 5";
}

function percent(value: number | null) {
  return value === null ? "—" : value + "%";
}

function Stars({ value }: { value: number | null }) {
  if (value === null) return null;
  return <Box aria-hidden="true" display="inline-block" position="relative" whiteSpace="nowrap" color="gray.400" letterSpacing="1px">
    ★★★★★
    <Box position="absolute" top={0} left={0} width={value * 20 + "%"} overflow="hidden" color="orange.600">★★★★★</Box>
  </Box>;
}

export function SummaryCards({ summary }: { summary: SummaryData }) {
  const values = [
    ["Assigned", summary.assigned], ["Completed", summary.completed], ["On time", summary.on_time],
    ["Late", summary.late], ["Pending", summary.pending], ["Efficiency", percent(summary.efficiency)], ["Rating", rating(summary.rating)],
  ];
  return <SimpleGrid columns={{ base: 2, md: 4, xl: 7 }} gap={3}>
    {values.map(([label, value]) => <Box key={label} p={4} bg="white" borderWidth="1px" borderRadius="lg">
      <Text fontSize="sm" color="gray.600">{label}</Text><Text fontSize="xl" fontWeight="bold">{value}</Text>
      {label === "Rating" && <Stars value={summary.rating} />}
    </Box>)}
  </SimpleGrid>;
}

const columns = [
  ["name", "Employee"],
  ["email", "Email"],
  ["rating", "Rating out of 5"],
  ["efficiency", "Efficiency"],
  ["assigned", "Assigned"],
  ["completed", "Completed"],
  ["on_time", "On time"],
  ["late", "Late"],
  ["pending", "Pending"],
  ["low_productivity", "Less productivity by resource"],
  ["new_site_info", "New information from site"],
  ["delayed_site_info", "Delayed information from site"],
  ["revised_site_info", "Revised information from site"],
  ["acc_issue", "ACC issue"],
  ["internet_issue", "Internet issue"],
  ["sheet_creation", "Sheet creation"],
  ["sheet_revision", "Sheet revision"],
  ["modelling_assigned", "Modelling man-days assigned"],
  ["modelling_taken", "Modelling man-days taken"],
] as const;
export type SummaryColumn = typeof columns[number][0];

function summaryValue(summary: SummaryData, key: SummaryColumn) {
  if (key === "name" || key === "email") return summary.employee[key];
  if (key === "rating") return rating(summary.rating);
  if (key === "efficiency") return percent(summary.efficiency);
  return summary[key];
}

export function SummaryTable({ summaries, onSelect, busy, sort, onSort }: {
  summaries: SummaryData[];
  onSelect: (id: number) => void;
  busy?: boolean;
  sort: string;
  onSort: (key: SummaryColumn) => void;
}) {
  if (!summaries.length) return <Text p={5} color="gray.600">Add an employee to see their summary.</Text>;
  return <TableContainer>
    <Table size="sm">
      <Thead><Tr>{columns.map(([key, label]) => {
        const order = sort === key + ":asc" ? "ascending" : sort === key + ":desc" ? "descending" : undefined;
        return <Th key={key} px={3} aria-sort={order}>
          <Button variant="ghost" size="sm" px={1} isDisabled={busy} onClick={() => onSort(key)}>
            {label}{order && <span aria-hidden="true">{order === "ascending" ? " ↑" : " ↓"}</span>}
          </Button>
        </Th>;
      })}</Tr></Thead>
      <Tbody>{summaries.map(summary => <Tr key={summary.employee.id}
        cursor={busy ? "default" : "pointer"} _hover={busy ? undefined : { bg: "blue.50" }}
        _focusWithin={{ bg: "blue.50" }}
        onClick={busy ? undefined : () => onSelect(summary.employee.id)}>
        <Td px={3}><Button variant="link" colorScheme="blue" size="sm" isDisabled={busy} aria-label={`View tasks for ${summary.employee.name}`}
          onClick={event => {
            event.stopPropagation();
            onSelect(summary.employee.id);
          }}>{summary.employee.name}</Button></Td>
        {columns.slice(1).map(([key]) => <Td key={key} isNumeric={key !== "email"} px={3}>
          {key === "rating" ?
            <Badge colorScheme="blue">{summary.rating?.toFixed(2) ?? "—"}</Badge> : summaryValue(summary, key)}
        </Td>)}
      </Tr>)}</Tbody>
    </Table>
  </TableContainer>;
}
