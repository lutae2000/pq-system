import { toDateInputValueFromDigits as formatDate } from "@/modules/common/formatters";

import type { WorkOverlapEngineerContractRecord } from "../api";
import { getRecognizedDays } from "../domain/contractParticipation";
import { getWorkOverlapContractStatus } from "../workOverlapContractColumns";

type EngineerContracts = {
  engineerId: string;
  name: string;
  contracts: WorkOverlapEngineerContractRecord[];
};

export async function downloadEngineerContractsWorkbook(
  engineers: readonly EngineerContracts[],
  referenceDate: string,
  taskPeriodDays: number,
) {
  const { Workbook } = await import("exceljs-community/dist/exceljs.min.js");
  const workbook = new Workbook();
  const sheet = workbook.addWorksheet("기술인별 참여 계약 현황", { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = [
    { header: "기술인 ID", width: 14 },
    { header: "성명", width: 16 },
    { header: "상태", width: 10 },
    { header: "관리번호", width: 14 },
    { header: "구분", width: 10 },
    { header: "공개계약", width: 12 },
    { header: "용역명", width: 42 },
    { header: "발주처", width: 26 },
    { header: "계약금액", width: 18, style: { numFmt: "#,##0.##" } },
    { header: "지분금액", width: 18, style: { numFmt: "#,##0.##" } },
    { header: "착수일", width: 14 },
    { header: "준공일", width: 14 },
    { header: "관리용역 준공일", width: 18 },
    { header: "중지일", width: 14 },
    { header: "중지종료일", width: 14 },
    { header: "잔여일", width: 12 },
    { header: "인정일수", width: 12 },
    { header: "참여구분", width: 16 },
    { header: "PQ대상자 여부", width: 16 },
    { header: "비고", width: 28 },
  ];
  sheet.getRow(1).font = { bold: true };
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: sheet.columns.length } };

  for (const { engineerId, name, contracts } of engineers) {
    for (const contract of contracts) {
      sheet.addRow([
        engineerId, name, getWorkOverlapContractStatus(contract, referenceDate).label,
        contract.contractNo, contract.serviceType, contract.publicContractYn ? "공개" : "미공개",
        contract.serviceName, contract.clientName, contract.contractAmount, contract.shareAmount,
        formatDate(contract.constructionStartDate), formatDate(contract.constructionCompleteDate),
        formatDate(contract.managementServiceCompleteDate), formatDate(contract.constructionStopFromDate),
        formatDate(contract.constructionStopToDate), contract.remainDate,
        getRecognizedDays(contract.remainDate, taskPeriodDays), contract.participationType,
        contract.pqTargetYn == null ? null : contract.pqTargetYn ? "대상" : "미대상", contract.remark,
      ]);
    }
  }

  const fileData = await workbook.xlsx.writeBuffer();
  const blob = new Blob([fileData], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `기술인별_참여계약현황_${referenceDate}.xlsx`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
