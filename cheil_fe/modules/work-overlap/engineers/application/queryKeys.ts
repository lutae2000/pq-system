import type { EngineerProfileListFilters } from "@/modules/pq/engineers/api";

export const workOverlapEngineerQueryKeys = {
  all: ["work-overlap", "engineers"] as const,
  profiles: (filters: EngineerProfileListFilters) => ["work-overlap", "engineers", "profiles", filters] as const,
  contractsRoot: () => ["work-overlap", "engineers", "contracts"] as const,
  contracts: (params: {
    engineerId: string;
    excludeCompleted: boolean;
    referenceDate: string;
    remainingDays: number;
    taskPeriodDays: number;
    page: number;
    size: number;
  }) => [...workOverlapEngineerQueryKeys.contractsRoot(), params] as const,
};
