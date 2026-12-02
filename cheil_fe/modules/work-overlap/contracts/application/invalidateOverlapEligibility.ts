import type { QueryClient } from "@tanstack/react-query";
import { workOverlapDocumentsQueryKeys } from "@/modules/pq/work-overlap-docs/application/queryKeys";
import { workOverlapEngineerQueryKeys } from "@/modules/work-overlap/engineers/application/queryKeys";

export function invalidateOverlapEligibility(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: workOverlapEngineerQueryKeys.contractsRoot() }),
    queryClient.invalidateQueries({ queryKey: workOverlapDocumentsQueryKeys.contractsRoot() }),
  ]);
}
