const remarkLabels = new Map([
  ["order_client", "발주자"],
  ["construction_type", "공사종류"],
  ["summary", "개요"],
]);

export function isProjectHistoryRemarkField(field: string) {
  return field === "remark" || remarkLabels.has(field);
}

function remarkParts(remark: string) {
  return remark.split(" | ").map((part) => {
    const separator = part.indexOf(":");
    const label = separator < 0 ? "" : part.slice(0, separator).trim();
    for (const [field, fieldLabel] of remarkLabels) {
      if (label === fieldLabel) {
        return { part, field, value: part.slice(separator + 1).trim() };
      }
    }
    return { part, field: "remark", value: part };
  });
}

export function readProjectHistoryRemarkField(remark: string | undefined, field: string) {
  return remark === undefined ? undefined : remarkParts(remark)
    .filter((part) => part.field === field)
    .map((part) => part.value)
    .join(" | ");
}

export function updateProjectHistoryRemarkField(remark: string, field: string, value: string) {
  const cleanedValue = value.trim();
  if (cleanedValue === readProjectHistoryRemarkField(remark, field)) return remark;

  const label = remarkLabels.get(field);
  const replacement = label && cleanedValue ? `${label}: ${cleanedValue}` : cleanedValue;
  const parts = remarkParts(remark);
  const index = parts.findIndex((part) => part.field === field);
  const nextParts = parts.filter((part) => part.field !== field).map((part) => part.part);
  if (replacement) nextParts.splice(index < 0 ? nextParts.length : index, 0, replacement);
  return nextParts.filter(Boolean).join(" | ");
}
