import { FormControl, FormLabel, Select, Textarea } from "@chakra-ui/react";
import type { Task } from "../types";

const reasons = [
  "New information from site", "Delayed information from site", "Revised information from site",
  "Less productivity by the resource", "ACC issue", "Internet issue",
];

export function delayFields(data: FormData) {
  return {
    delay_reason: String(data.get("delay_reason") ?? "") || null,
    delay_remark: String(data.get("delay_remark") ?? "") || null,
  };
}

export function DelayFields({ task }: { task: Task | null }) {
  return <>
    <FormControl><FormLabel>Delay reason</FormLabel>
      <Select name="delay_reason" placeholder="Select delay reason" defaultValue={task?.delay_reason ?? ""}>
        {reasons.map(reason => <option key={reason}>{reason}</option>)}
      </Select>
    </FormControl>
    <FormControl><FormLabel>Admin remarks</FormLabel>
      <Textarea name="delay_remark" defaultValue={task?.delay_remark ?? ""} maxLength={4000} />
    </FormControl>
  </>;
}
