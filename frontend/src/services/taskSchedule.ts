export function isTaskDelayed(endDate: string, completionDate: string | null, today = new Date()): boolean {
  if (!endDate) return false;
  if (completionDate) return completionDate > endDate;

  const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  return localDate > endDate;
}
