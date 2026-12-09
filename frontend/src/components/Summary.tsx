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

export function SummaryTable({ summaries, onSelect, busy }: {
  summaries: SummaryData[]; onSelect: (id: number) => void; busy?: boolean;
}) {
  if (!summaries.length) return <Text p={5} color="gray.600">Add an employee to see their summary.</Text>;
  return <TableContainer>
    <Table size="sm">
      <Thead><Tr><Th>Employee</Th><Th isNumeric>Assigned</Th><Th isNumeric>Completed</Th><Th isNumeric>On time</Th>
        <Th isNumeric>Late</Th><Th isNumeric>Pending</Th><Th isNumeric>Efficiency</Th><Th isNumeric>Rating</Th><Th>Details</Th></Tr></Thead>
      <Tbody>{summaries.map(summary => <Tr key={summary.employee.id}
        cursor={busy ? "default" : "pointer"} _hover={busy ? undefined : { bg: "blue.50" }}
        _focusWithin={{ bg: "blue.50" }}
        onClick={busy ? undefined : () => onSelect(summary.employee.id)}>
        <Td><Text fontWeight="semibold">{summary.employee.name}</Text><Text color="gray.600">{summary.employee.email}</Text></Td>
        <Td isNumeric>{summary.assigned}</Td><Td isNumeric>{summary.completed}</Td><Td isNumeric>{summary.on_time}</Td>
        <Td isNumeric>{summary.late}</Td><Td isNumeric>{summary.pending}</Td><Td isNumeric>{percent(summary.efficiency)}</Td>
        <Td isNumeric><Badge colorScheme="blue">{rating(summary.rating)}</Badge><Box><Stars value={summary.rating} /></Box></Td>
        <Td><Button size="sm" isDisabled={busy} aria-label={`View tasks for ${summary.employee.name}`}
          onClick={event => {
            event.stopPropagation();
            onSelect(summary.employee.id);
          }}>View tasks</Button></Td>
      </Tr>)}</Tbody>
    </Table>
  </TableContainer>;
}
