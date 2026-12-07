const root = ["company-performances"] as const;
const lists = [...root, "list"] as const;

export const companyPerformanceQueryKeys = {
  all: root,
  lists,
  list: (params: Record<string, unknown>) => [...lists, params] as const,
  constructionKinds: (seq: number) => [...root, "construction-kinds", seq] as const,
  engineers: (seq: number) => [...root, "engineers", seq] as const,
  contractPeriods: (seq: number) => [...root, "contract-periods", seq] as const,
} as const;
