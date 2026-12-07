export const projectHistoryDateSortValue = (value: string | number | null | undefined) => {
  const digits = String(value ?? "").replace(/\D/g, "").slice(0, 8);
  return digits.length === 8 ? Number(digits) : Number.MAX_SAFE_INTEGER;
};
