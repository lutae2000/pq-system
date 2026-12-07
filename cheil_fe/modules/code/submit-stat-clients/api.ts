import { apiClient } from "@/lib/http/apiClient";
import { apiRequest } from "@/lib/http/apiRequest";

const CLIENT_API = "/pq/submit-stat-clients";

export type SubmissionStatClientDto = {
  code: string;
  clientName: string;
  sortOrder: number;
  enabled: boolean;
  createdAt?: string | null;
  createdId?: string | null;
  lastChangedAt?: string | null;
  lastChangedId?: string | null;
};

export type SubmissionStatClientOptionDto = Pick<SubmissionStatClientDto, "code" | "clientName" | "enabled">;

export type SubmissionStatClientSearchParams = {
  page: number;
  size: number;
  keyword: string;
  enabled?: boolean;
};

export function listSubmissionStatClients(params: SubmissionStatClientSearchParams) {
  return apiRequest(
    apiClient.get<{ content: SubmissionStatClientDto[]; totalElements: number }>(CLIENT_API, { params }),
    "제출현황 통계 발주처 목록을 불러오지 못했습니다.",
  );
}

export function listSubmissionStatClientOptions() {
  return apiRequest(
    apiClient.get<SubmissionStatClientOptionDto[]>("/pq/bid-notice/submission-stat-client-options"),
    "제출현황 통계 발주처 선택 목록을 불러오지 못했습니다.",
  );
}

export function saveSubmissionStatClient(client: SubmissionStatClientDto, isNew: boolean) {
  return apiRequest(
    isNew ? apiClient.post<void>(CLIENT_API, client) : apiClient.put<void>(CLIENT_API, client),
    "제출현황 통계 발주처를 저장하지 못했습니다.",
  );
}
