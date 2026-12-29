import { useMutation } from "@tanstack/react-query";

import { listWorkOverlapEngineerContracts, type WorkOverlapEngineerContractRecord } from "../api";

type ExportEngineer = { engineerId: string; name: string };
type ExportOptions = {
  engineers: readonly ExportEngineer[];
  excludeCompleted: boolean;
  referenceDate: string;
  remainingDays: number;
  taskPeriodDays: number;
  contractSelection?: { includedIds: readonly string[]; excludedIds: readonly string[] };
};

const EXPORT_PAGE_SIZE = 200;
const MAX_PARALLEL_ENGINEERS = 4;

async function loadEngineerContracts(engineer: ExportEngineer, options: ExportOptions) {
  const { excludeCompleted, referenceDate, remainingDays, taskPeriodDays } = options;
  const contracts = new Map<string, WorkOverlapEngineerContractRecord>();
  let page = 0;
  let totalPages: number;
  do {
    const result = await listWorkOverlapEngineerContracts(engineer.engineerId, {
      excludeCompleted, referenceDate, remainingDays, taskPeriodDays, page, size: EXPORT_PAGE_SIZE,
    });
    for (const contract of result.content) {
      if (!contracts.has(contract.contractNo)) contracts.set(contract.contractNo, contract);
    }
    totalPages = result.totalPages;
    page++;
  } while (page < totalPages);

  return { ...engineer, contracts: Array.from(contracts.values()) };
}

export function useWorkOverlapEngineerContractExport(canRead: boolean) {
  return useMutation({
    mutationFn: async (options: ExportOptions) => {
      if (!canRead || !options.referenceDate || options.remainingDays < 1 || options.engineers.length === 0) {
        throw new Error("엑셀 다운로드에 필요한 조회 조건과 기술인을 확인해 주세요.");
      }
      const results = [];
      for (let index = 0; index < options.engineers.length; index += MAX_PARALLEL_ENGINEERS) {
        const batch = options.engineers.slice(index, index + MAX_PARALLEL_ENGINEERS);
        results.push(...await Promise.all(batch.map((engineer) => loadEngineerContracts(engineer, options))));
      }
      const includedIds = new Set(options.contractSelection?.includedIds);
      const excludedIds = new Set(options.contractSelection?.excludedIds);
      const exportResults = options.contractSelection
        ? results.map((engineer) => ({
            ...engineer,
            contracts: engineer.contracts.filter((contract) =>
              (contract.checkYn || includedIds.has(contract.contractNo)) && !excludedIds.has(contract.contractNo)),
          }))
        : results;
      if (exportResults.every(({ contracts }) => contracts.length === 0)) return false;

      const { downloadEngineerContractsWorkbook } = await import("../presentation/engineerContractsExcel");
      await downloadEngineerContractsWorkbook(exportResults, options.referenceDate);
      return true;
    },
  });
}
