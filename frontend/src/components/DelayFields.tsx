import { useState } from "react";
import { FormControl, FormLabel, Input, Select, Textarea } from "@chakra-ui/react";
import { Workdays } from "./Workdays";
import type { Task } from "../types";

const reasons = [
  "New information from site", "Delayed information from site", "Revised information from site",
  "Less productivity by the resource", "ACC issue", "Internet issue",
];

export function delayFields(data: FormData) {
  return {
    delay_reason: String(data.get("delay_reason") ?? "") || null,
    revised_workdays: data.get("revised_target_date") ? data.getAll("revised_workdays").map(String) : null,
    revised_target_date: String(data.get("revised_target_date") ?? "") || null,
    delay_remark: String(data.get("delay_remark") ?? "") || null,
  };
}

export function DelayFields({ task, start = task?.start_date ?? "" }: { task: Task | null; start?: string }) {
  const [target, setTarget] = useState(task?.revised_target_date ?? "");
  const [reason, setReason] = useState(task?.delay_reason ?? "");
  return <>
    <FormControl><FormLabel>Delay reason</FormLabel>
      <Select name="delay_reason" placeholder="Select delay reason" value={reason} onChange={event => setReason(event.target.value)}>
        {reasons.map(reason => <option key={reason}>{reason}</option>)}
      </Select>
    </FormControl>
    {reason && reason !== "Less productivity by the resource" && <FormControl>
      <FormLabel>Revised target date</FormLabel>
      <Input type="date" name="revised_target_date" value={target} onChange={event => setTarget(event.target.value)} />
      <Workdays start={start} end={target} name="revised_workdays" saved={task?.revised_workdays} />
    </FormControl>}
    <FormControl><FormLabel>Admin remarks</FormLabel>
      <Textarea name="delay_remark" defaultValue={task?.delay_remark ?? ""} maxLength={4000} />
    </FormControl>
  </>;
}
