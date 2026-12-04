export function getRecognizedDays(remainingDays: number | null | undefined, taskPeriodDays: number) {
  if (remainingDays == null) return null;
  const days = Math.max(0, remainingDays);
  return taskPeriodDays > 0 ? Math.min(days, taskPeriodDays) : days;
}
