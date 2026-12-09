import { useQuery } from "@tanstack/react-query";
import { parseDateInput } from "@/modules/common/formatters";

import {
  getWorkOverlapContract,
  getWorkOverlapRemainingDays,
  listWorkOverlapContractEngineerCandidates,
  listWorkOverlapContractEngineerHistories,
  listWorkOverlapContractEngineers,
  listWorkOverlapSuspensions,
} from "@/modules/work-overlap/contracts/api";
import { workOverlapContractQueryKeys } from "@/modules/work-overlap/contracts/application/queryKeys";

export function useWorkOverlapContractDetailQueries({
  canRead,
  contractNo,
  constructionCompleteDate,
  managementServiceCompleteDate,
  enabled,
  engineerKeyword,
}: {
  canRead: boolean;
  contractNo: string;
  constructionCompleteDate: string | null;
  managementServiceCompleteDate: string | null;
  enabled: boolean;
  engineerKeyword: string;
}) {
  const engineersQuery = useQuery({
    queryKey: workOverlapContractQueryKeys.engineers(contractNo),
    queryFn: () => listWorkOverlapContractEngineers(contractNo),
    enabled: enabled && canRead && Boolean(contractNo),
    refetchOnMount: "always",
  });
  const contractQuery = useQuery({
    queryKey: workOverlapContractQueryKeys.detail(contractNo),
    queryFn: () => getWorkOverlapContract(contractNo),
    enabled: enabled && canRead && Boolean(contractNo),
    refetchOnMount: "always",
  });
  const serviceEnd = parseDateInput(constructionCompleteDate ?? "", "date") || "";
  const managementEnd = parseDateInput(managementServiceCompleteDate ?? "", "date") || "";
  const remainingDaysQuery = useQuery({
    queryKey: workOverlapContractQueryKeys.remainingDays(contractNo, serviceEnd, managementEnd),
    queryFn: () => getWorkOverlapRemainingDays({
      contractNo: contractNo || undefined,
      constructionCompleteDate: serviceEnd || undefined,
      managementServiceCompleteDate: managementEnd || undefined,
    }),
    enabled: enabled && canRead && Boolean(serviceEnd || managementEnd),
  });
  const historiesQuery = useQuery({
    queryKey: workOverlapContractQueryKeys.engineerHistories(contractNo),
    queryFn: () => listWorkOverlapContractEngineerHistories(contractNo),
    enabled: enabled && canRead && Boolean(contractNo),
  });
  const periodHistoriesQuery = useQuery({
    queryKey: workOverlapContractQueryKeys.suspensions(contractNo),
    queryFn: () => listWorkOverlapSuspensions(contractNo),
    enabled: enabled && canRead && Boolean(contractNo),
  });
  const engineerCandidatesQuery = useQuery({
    queryKey: workOverlapContractQueryKeys.engineerCandidates(engineerKeyword),
    queryFn: () =>
      listWorkOverlapContractEngineerCandidates({ keyword: engineerKeyword, limit: 30 }),
    enabled: enabled && canRead && engineerKeyword.length > 0,
  });

  return {
    contractQuery,
    engineerCandidatesQuery,
    engineersQuery,
    historiesQuery,
    periodHistoriesQuery,
    remainingDaysQuery,
  };
}
