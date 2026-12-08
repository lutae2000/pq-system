import { apiClient } from "@/lib/http/apiClient";
import { apiRequest } from "@/lib/http/apiRequest";

const WORK_OVERLAP_CONTRACTS_API = "/work-overlap-contracts";

export const WORK_OVERLAP_CONTRACT_PAGE_SIZE = 100;

export type WorkOverlapContractRecord = {
  contractNo: string;
  serviceType: string | null;
  clientName: string | null;
  supervisingDepartmentCode?: string | null;
  publicContractYn: boolean;
  serviceName: string;
  constructionStartDate: string | null;
  constructionCompleteDate: string | null;
  managementServiceCompleteDate: string | null;
  constructionStopFromDate: string | null;
  constructionStopToDate: string | null;
  restartDate: string | null;
  remainDate?: number | null;
  contractAmount: number | null;
  shareAmount: number | null;
  jointContractRatio?: string | null;
  performanceCertification: boolean;
  participateListDocument: boolean;
  cemsConfirm: boolean;
  remark: string | null;
  createdAt: string | null;
  createdId: string | null;
  lastChangedAt: string | null;
  lastChangedId: string | null;
};

export type WorkOverlapContractPageResponse = {
  content: WorkOverlapContractRecord[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first?: boolean;
  last?: boolean;
};

export type WorkOverlapContactGroup = "COMPANY" | "JOINT_CONTRACTOR";

export type WorkOverlapContactInput = {
  responsibility: string | null;
  department: string | null;
  name: string;
  phone: string | null;
};

export type WorkOverlapContactRecord = WorkOverlapContactInput & { id: number };

export type WorkOverlapTeamCommentInput = { author: string; comment: string };
export type WorkOverlapTeamCommentRecord = WorkOverlapTeamCommentInput & {
  id: number;
  commentedAt: string;
  ownedByCurrentUser: boolean;
};

type ContractNotesPage<T> = Omit<WorkOverlapContractPageResponse, "content"> & { content: T[] };
type ContractNotesPageParams = { page: number; size: number };

const contactsPath = (contractNo: string, group: WorkOverlapContactGroup) =>
  `${WORK_OVERLAP_CONTRACTS_API}/${encodeURIComponent(contractNo)}/contacts/${group}`;
const commentsPath = (contractNo: string) =>
  `${WORK_OVERLAP_CONTRACTS_API}/${encodeURIComponent(contractNo)}/team-comments`;

export function listWorkOverlapContacts(contractNo: string, group: WorkOverlapContactGroup, params: ContractNotesPageParams) {
  return apiRequest(apiClient.get<ContractNotesPage<WorkOverlapContactRecord>>(contactsPath(contractNo, group), { params }),
    "담당자 정보를 불러오지 못했습니다.");
}

export function saveWorkOverlapContact(contractNo: string, group: WorkOverlapContactGroup, input: WorkOverlapContactInput, id?: number) {
  const path = contactsPath(contractNo, group);
  return apiRequest(id === undefined
    ? apiClient.post<WorkOverlapContactRecord>(path, input)
    : apiClient.put<WorkOverlapContactRecord>(`${path}/${id}`, input), "담당자 정보를 저장하지 못했습니다.");
}

export function deleteWorkOverlapContact(contractNo: string, group: WorkOverlapContactGroup, id: number) {
  return apiRequest(apiClient.delete<void>(`${contactsPath(contractNo, group)}/${id}`), "담당자 정보를 삭제하지 못했습니다.");
}

export function listWorkOverlapTeamComments(contractNo: string, params: ContractNotesPageParams) {
  return apiRequest(apiClient.get<ContractNotesPage<WorkOverlapTeamCommentRecord>>(commentsPath(contractNo), { params }),
    "팀 코멘트를 불러오지 못했습니다.");
}

export function createWorkOverlapTeamComment(contractNo: string, input: WorkOverlapTeamCommentInput & { commentedAt: string }) {
  return apiRequest(apiClient.post<WorkOverlapTeamCommentRecord>(commentsPath(contractNo), input), "팀 코멘트를 등록하지 못했습니다.");
}

export function updateWorkOverlapTeamComment(contractNo: string, id: number, input: WorkOverlapTeamCommentInput) {
  return apiRequest(apiClient.put<WorkOverlapTeamCommentRecord>(`${commentsPath(contractNo)}/${id}`, input), "팀 코멘트를 수정하지 못했습니다.");
}

export function deleteWorkOverlapTeamComment(contractNo: string, id: number) {
  return apiRequest(apiClient.delete<void>(`${commentsPath(contractNo)}/${id}`), "팀 코멘트를 삭제하지 못했습니다.");
}

export type WorkOverlapContractSearchParams = {
  keyword: string;
  serviceType: string;
  clientName: string;
  engineerName: string;
  constructionStartDateFrom: string;
  constructionStartDateTo: string;
  performanceCertification: string;
  participateListDocument: string;
  cemsConfirm: string;
  status: string;
  referenceDate: string;
  page: number;
  size: number;
};

export type WorkOverlapContractSummaryParams = Omit<
  WorkOverlapContractSearchParams,
  "page" | "size"
> & {};

export type WorkOverlapContractSummaryResponse = {
  progressCount: number;
  completedCount: number;
  stoppedCount: number;
  processedCount: number;
  unprocessedCount: number;
  contractCount: number;
  contractAmount: number;
};

export type WorkOverlapContractRequest = Omit<
  WorkOverlapContractRecord,
  "contractNo" | "createdAt" | "createdId" | "lastChangedAt" | "lastChangedId"
  | "constructionStopFromDate" | "constructionStopToDate" | "restartDate" | "remainDate"
>;

export type WorkOverlapContractEngineerRecord = {
  sequenceNo: number | null;
  isNew?: boolean;
  tempRowId?: number;
  engineerId: string | null;
  name: string | null;
  birthDate: string | null;
  field: string | null;
  participationDate: string | null;
  participationEndDate: string | null;
  participationType: string | null;
  pqTargetYn: boolean | null;
  remark: string | null;
};

export type WorkOverlapContractEngineerRequest = Omit<
  WorkOverlapContractEngineerRecord,
  "isNew" | "tempRowId" | "name" | "birthDate"
>;

export type WorkOverlapContractEngineerChangeRequest = {
  sequenceNo: number | null;
  beforeEngineerId: string | null;
  afterEngineerId: string | null;
  changeContent: string;
  historyField: string | null;
  historyParticipationType: string | null;
  historyParticipationStartDate: string | null;
  historyParticipationEndDate: string | null;
  field: string | null;
  participationDate: string | null;
  participationEndDate: string | null;
  participationType: string | null;
  pqTargetYn: boolean | null;
  remark: string | null;
};

export type WorkOverlapContractEngineerHistoryRecord = {
  id: number;
  changedAt: string | null;
  beforeEngineerId: string | null;
  beforeEngineerName: string | null;
  beforeEngineerBirthDate: string | null;
  afterEngineerId: string | null;
  afterEngineerName: string | null;
  afterEngineerBirthDate: string | null;
  beforeField: string | null;
  beforeParticipationType: string | null;
  beforeParticipationStartDate: string | null;
  beforeParticipationEndDate: string | null;
  afterField: string | null;
  afterParticipationType: string | null;
  afterParticipationStartDate: string | null;
  afterParticipationEndDate: string | null;
  changeContent: string | null;
};

export type WorkOverlapSuspensionInput = {
  stopStartDate: string;
  stopEndDate: string | null;
  restartDate: string | null;
};

export type WorkOverlapSuspension = Omit<WorkOverlapSuspensionInput, "stopStartDate"> & {
  id: number;
  rowNo: number | null;
  stopStartDate: string | null;
};

const suspensionsPath = (contractNo: string) =>
  `${WORK_OVERLAP_CONTRACTS_API}/${encodeURIComponent(contractNo)}/suspensions`;

export function listWorkOverlapSuspensions(contractNo: string) {
  return apiRequest(apiClient.get<WorkOverlapSuspension[]>(suspensionsPath(contractNo)), "공사 중지 이력을 불러오지 못했습니다.");
}

export function saveWorkOverlapSuspension(contractNo: string, input: WorkOverlapSuspensionInput, id?: number) {
  const path = suspensionsPath(contractNo);
  return apiRequest(id === undefined ? apiClient.post(path, input) : apiClient.put(`${path}/${id}`, input),
    "공사 중지 이력을 저장하지 못했습니다.");
}

export function deleteWorkOverlapSuspension(contractNo: string, id: number) {
  return apiRequest(apiClient.delete(`${suspensionsPath(contractNo)}/${id}`), "공사 중지 이력을 삭제하지 못했습니다.");
}

export type WorkOverlapContractEngineerCandidate = {
  engineerId: string;
  name: string | null;
  birthDate: string | null;
  field: string | null;
};

const normalizeQueryValue = (value: string | null | undefined) => {
  const normalized = value?.trim() ?? "";
  return normalized ? normalized : undefined;
};

const normalizeDateQueryValue = (value: string | null | undefined) => {
  const normalized = value?.trim().replaceAll("-", "") ?? "";
  return normalized ? normalized : undefined;
};

export async function listWorkOverlapContracts(
  params: WorkOverlapContractSearchParams,
): Promise<WorkOverlapContractPageResponse> {
  return apiRequest(
    apiClient.get<WorkOverlapContractPageResponse>(WORK_OVERLAP_CONTRACTS_API, {
      params: {
        keyword: normalizeQueryValue(params.keyword),
        serviceType: normalizeQueryValue(params.serviceType),
        clientName: normalizeQueryValue(params.clientName),
        engineerName: normalizeQueryValue(params.engineerName),
        constructionStartDateFrom: normalizeDateQueryValue(
          params.constructionStartDateFrom,
        ),
        constructionStartDateTo: normalizeDateQueryValue(
          params.constructionStartDateTo,
        ),
        performanceCertification: normalizeQueryValue(
          params.performanceCertification,
        ),
        participateListDocument: normalizeQueryValue(
          params.participateListDocument,
        ),
        cemsConfirm: normalizeQueryValue(params.cemsConfirm),
        status: normalizeQueryValue(params.status),
        referenceDate: normalizeDateQueryValue(params.referenceDate),
        page: Math.max(0, Math.trunc(params.page)),
        size: Math.max(1, Math.trunc(params.size)),
      },
    }),
    "업무중복도 계약 목록을 불러오지 못했습니다.",
  );
}

export async function getWorkOverlapContractSummary(
  params: WorkOverlapContractSummaryParams,
): Promise<WorkOverlapContractSummaryResponse> {
  return apiRequest(
    apiClient.get<WorkOverlapContractSummaryResponse>(
      `${WORK_OVERLAP_CONTRACTS_API}/summary`,
      {
        params: {
          keyword: normalizeQueryValue(params.keyword),
          serviceType: normalizeQueryValue(params.serviceType),
          clientName: normalizeQueryValue(params.clientName),
          engineerName: normalizeQueryValue(params.engineerName),
          constructionStartDateFrom: normalizeDateQueryValue(
            params.constructionStartDateFrom,
          ),
          constructionStartDateTo: normalizeDateQueryValue(
            params.constructionStartDateTo,
          ),
          performanceCertification: normalizeQueryValue(
            params.performanceCertification,
          ),
          participateListDocument: normalizeQueryValue(
            params.participateListDocument,
          ),
          cemsConfirm: normalizeQueryValue(params.cemsConfirm),
          status: normalizeQueryValue(params.status),
          referenceDate: normalizeDateQueryValue(params.referenceDate),
        },
      },
    ),
    "업무중복도 계약 요약을 불러오지 못했습니다.",
  );
}

export async function getWorkOverlapContract(
  contractNo: string,
): Promise<WorkOverlapContractRecord> {
  return apiRequest(
    apiClient.get<WorkOverlapContractRecord>(
      `${WORK_OVERLAP_CONTRACTS_API}/${encodeURIComponent(contractNo)}`,
    ),
    "업무중복도 계약 정보를 불러오지 못했습니다.",
  );
}

export function getWorkOverlapRemainingDays(params: {
  contractNo?: string;
  constructionCompleteDate?: string;
  managementServiceCompleteDate?: string;
}) {
  return apiRequest(
    apiClient.get<{ remainDate: number | null }>(`${WORK_OVERLAP_CONTRACTS_API}/remaining-days`, { params }),
    "잔여일을 계산하지 못했습니다.",
  );
}

export async function createWorkOverlapContract(
  requestBody: WorkOverlapContractRequest,
): Promise<WorkOverlapContractRecord> {
  return apiRequest(
    apiClient.post<WorkOverlapContractRecord>(
      WORK_OVERLAP_CONTRACTS_API,
      requestBody,
    ),
    "업무중복도 계약 정보를 저장하지 못했습니다.",
  );
}

export async function updateWorkOverlapContract(
  contractNo: string,
  requestBody: WorkOverlapContractRequest,
): Promise<WorkOverlapContractRecord> {
  return apiRequest(
    apiClient.put<WorkOverlapContractRecord>(
      `${WORK_OVERLAP_CONTRACTS_API}/${encodeURIComponent(contractNo)}`,
      requestBody,
    ),
    "업무중복도 계약 정보를 저장하지 못했습니다.",
  );
}

export async function deleteWorkOverlapContract(
  contractNo: string,
): Promise<void> {
  await apiRequest(
    apiClient.delete(
      `${WORK_OVERLAP_CONTRACTS_API}/${encodeURIComponent(contractNo)}`,
    ),
    "업무중복도 계약 정보를 삭제하지 못했습니다.",
  );
}

export async function listWorkOverlapContractEngineers(
  contractNo: string,
): Promise<WorkOverlapContractEngineerRecord[]> {
  return apiRequest(
    apiClient.get<WorkOverlapContractEngineerRecord[]>(
      `${WORK_OVERLAP_CONTRACTS_API}/${encodeURIComponent(contractNo)}/engineers`,
    ),
    "참여기술인 목록을 불러오지 못했습니다.",
  );
}

export async function listWorkOverlapContractEngineerHistories(
  contractNo: string,
): Promise<WorkOverlapContractEngineerHistoryRecord[]> {
  return apiRequest(
    apiClient.get<WorkOverlapContractEngineerHistoryRecord[]>(
      `${WORK_OVERLAP_CONTRACTS_API}/${encodeURIComponent(contractNo)}/engineer-histories`,
    ),
    "참여기술인 변경이력을 불러오지 못했습니다.",
  );
}

export async function deleteWorkOverlapContractEngineerHistory(
  contractNo: string,
  historyId: number,
): Promise<void> {
  await apiRequest(
    apiClient.delete(
      `${WORK_OVERLAP_CONTRACTS_API}/${encodeURIComponent(contractNo)}/engineer-histories/${encodeURIComponent(historyId)}`,
    ),
    "참여기술인 변경이력을 삭제하지 못했습니다.",
  );
}

export async function listWorkOverlapContractEngineerCandidates(
  params: { keyword?: string; limit?: number } = {},
): Promise<WorkOverlapContractEngineerCandidate[]> {
  return apiRequest(
    apiClient.get<WorkOverlapContractEngineerCandidate[]>(
      `${WORK_OVERLAP_CONTRACTS_API}/engineer-candidates`,
      {
        params: {
          keyword: normalizeQueryValue(params.keyword),
          limit: params.limit ?? 30,
        },
      },
    ),
    "기술인 인사정보를 불러오지 못했습니다.",
  );
}

export async function createWorkOverlapContractEngineer(
  contractNo: string,
  requestBody: WorkOverlapContractEngineerRequest,
): Promise<WorkOverlapContractEngineerRecord> {
  return apiRequest(
    apiClient.post<WorkOverlapContractEngineerRecord>(
      `${WORK_OVERLAP_CONTRACTS_API}/${encodeURIComponent(contractNo)}/engineers`,
      requestBody,
    ),
    "참여기술인을 저장하지 못했습니다.",
  );
}

export async function updateWorkOverlapContractEngineer(
  contractNo: string,
  engineerId: string,
  sequenceNo: number | null,
  requestBody: WorkOverlapContractEngineerChangeRequest,
): Promise<WorkOverlapContractEngineerRecord> {
  return apiRequest(
    apiClient.put<WorkOverlapContractEngineerRecord>(
      `${WORK_OVERLAP_CONTRACTS_API}/${encodeURIComponent(contractNo)}/engineers/${encodeURIComponent(engineerId)}/sequences/${sequenceNo ?? 0}`,
      requestBody,
    ),
    "참여기술인을 수정하지 못했습니다.",
  );
}

export async function deleteWorkOverlapContractEngineer(
  contractNo: string,
  engineerId: string,
  sequenceNo: number | null,
): Promise<void> {
  await apiRequest(
    apiClient.delete(
      `${WORK_OVERLAP_CONTRACTS_API}/${encodeURIComponent(contractNo)}/engineers/${encodeURIComponent(engineerId)}/sequences/${sequenceNo ?? 0}`,
    ),
    "참여기술인을 삭제하지 못했습니다.",
  );
}
