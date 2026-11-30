const exceededClassName = "participation-ratio-exceeded";

export function participationRatioCellClassName({ value }: { value?: unknown }) {
  return typeof value === "number" && value > 1 ? exceededClassName : "";
}

export const participationRatioHighlightSx = {
  [`& .MuiDataGrid-cell.${exceededClassName}`]: { bgcolor: "#fff3bf" },
};
