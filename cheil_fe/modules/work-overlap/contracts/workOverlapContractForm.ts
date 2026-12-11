import type { WorkOverlapContractRecord, WorkOverlapContractRequest, WorkOverlapSuspension } from "@/modules/work-overlap/contracts/api";
import { toDateInputValueFromDigits } from "@/modules/common/formatters";

const text = (value: string | null | undefined) => value ?? "";

export const workOverlapServiceTypeOptions = ["설계", "감리"].map((value) => ({ value, label: value }));


export const defaultWorkOverlapContractRecord = (): WorkOverlapContractRecord => ({

  contractNo: "",
  serviceType: "",
  clientName: "",
  supervisingDepartmentCode: null,
  publicContractYn: true,
  serviceName: "",
  constructionStartDate: null,
  constructionCompleteDate: null,
  managementServiceCompleteDate: null,
  constructionStopFromDate: null,
  constructionStopToDate: null,
  restartDate: null,
  contractAmount: null,
  shareAmount: null,
  jointContractRatio: null,
  performanceCertification: false,
  participateListDocument: false,
  cemsConfirm: false,
  cemsRegistered: false,
  remark: "",
  createdAt: null,
  createdId: null,
  lastChangedAt: null,
  lastChangedId: null,
});

export const displayText = (value: string | null | undefined) => (value?.trim() ? value : "");
export const formatNumberText = (value: number | null | undefined) =>
  value === null || value === undefined ? "" : Number(value).toLocaleString("ko-KR");
export const formatNumberInputValue = (value: number | null | undefined) =>
  value === null || value === undefined ? "" : String(value);

export const normalizeNumberInputValue = (value: string) => {
  const normalized = value.replaceAll(",", "").trim();
  if (!normalized) {
    return null;
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
};

export const formatDateInputValue = toDateInputValueFromDigits;

export const normalizeDateInputValue = (value: string | null | undefined) => {
  const normalized = text(value).replace(/\D/g, "").slice(0, 8);
  return normalized.length === 8 ? normalized : null;
};

export type WorkOverlapContractStatusDates = Pick<WorkOverlapContractRecord,
  "constructionCompleteDate" | "constructionStopFromDate" | "constructionStopToDate" | "restartDate"
>;

export type SuspensionDates = Pick<WorkOverlapSuspension, "stopStartDate" | "stopEndDate">;

function resolveLatestSuspension(
  contract: WorkOverlapContractStatusDates,
  latestSuspension?: SuspensionDates | null,
) {
  if (latestSuspension !== undefined) return latestSuspension;

  const { constructionStopFromDate, constructionStopToDate, restartDate } = contract;
  // Contract responses include the dates from the last saved history row.
  return constructionStopFromDate || constructionStopToDate || restartDate
    ? { stopStartDate: constructionStopFromDate, stopEndDate: constructionStopToDate }
    : null;
}

export function getWorkOverlapContractStatus(
  contract: WorkOverlapContractStatusDates,
  referenceDate: string,
  latestSuspension?: SuspensionDates | null,
) {
  const suspension = resolveLatestSuspension(contract, latestSuspension);
  const baseKey = normalizeDateInputValue(referenceDate) ?? "";
  const stopFromKey = normalizeDateInputValue(suspension?.stopStartDate);
  const stopToKey = normalizeDateInputValue(suspension?.stopEndDate);
  const completeKey = normalizeDateInputValue(contract.constructionCompleteDate);

  if ((stopFromKey || stopToKey) && (!stopFromKey || stopFromKey <= baseKey) && (!stopToKey || baseKey <= stopToKey)) {
    return "stopped";
  }
  return completeKey && baseKey > completeKey ? "completed" : "progress";
}

export const formatDateText = (value: string | null | undefined) => {
  const formatted = formatDateInputValue(value);
  return formatted || "";
};

export const formatPeriodText = (fromDate: string | null | undefined, toDate: string | null | undefined) => {
  const from = formatDateInputValue(fromDate);
  const to = formatDateInputValue(toDate);
  return from || to ? `${from || ""} ~ ${to || ""}` : "";
};

export const toWorkOverlapContractRequest = (
  draft: WorkOverlapContractRecord,
): WorkOverlapContractRequest => ({

  serviceType: text(draft.serviceType).trim() || null,
  clientName: text(draft.clientName).trim() || null,
  supervisingDepartmentCode: text(draft.supervisingDepartmentCode).trim() || null,
  publicContractYn: draft.publicContractYn,
  serviceName: text(draft.serviceName).trim(),
  constructionStartDate: normalizeDateInputValue(draft.constructionStartDate),
  constructionCompleteDate: normalizeDateInputValue(draft.constructionCompleteDate),
  managementServiceCompleteDate: normalizeDateInputValue(draft.managementServiceCompleteDate),
  contractAmount: draft.contractAmount,
  shareAmount: draft.shareAmount,
  jointContractRatio: text(draft.jointContractRatio).trim() || null,
  performanceCertification: draft.performanceCertification,
  participateListDocument: draft.participateListDocument,
  cemsConfirm: draft.cemsConfirm,
  cemsRegistered: draft.cemsRegistered,
  remark: text(draft.remark).trim() || null,
});
