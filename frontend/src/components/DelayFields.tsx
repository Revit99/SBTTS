import { useState } from "react";
import { FormControl, FormLabel, Input, Select, Textarea } from "@chakra-ui/react";
import type { Task } from "../types";

const reasons = [
  "New information from site", "Delayed information from site", "Revised information from site",
  "Less productivity by the resource", "ACC issue", "Internet issue",
];

export function delayFields(data: FormData) {
  return {
    delay_reason: String(data.get("delay_reason") ?? "") || null,
    revised_target_date: String(data.get("revised_target_date") ?? "") || null,
    delay_remark: String(data.get("delay_remark") ?? "") || null,
  };
}

export function DelayFields({ task }: { task: Task | null }) {
  const [reason, setReason] = useState(task?.delay_reason ?? "");
  return <>
    <FormControl><FormLabel>Delay reason</FormLabel>
      <Select name="delay_reason" placeholder="Select delay reason" value={reason} onChange={event => setReason(event.target.value)}>
        {reasons.map(reason => <option key={reason}>{reason}</option>)}
      </Select>
    </FormControl>
    {reason && reason !== "Less productivity by the resource" && <FormControl>
      <FormLabel>Revised target date</FormLabel>
      <Input type="date" name="revised_target_date" defaultValue={task?.revised_target_date ?? ""} />
    </FormControl>}
    <FormControl><FormLabel>Admin remarks</FormLabel>
      <Textarea name="delay_remark" defaultValue={task?.delay_remark ?? ""} maxLength={4000} />
    </FormControl>
  </>;
}
