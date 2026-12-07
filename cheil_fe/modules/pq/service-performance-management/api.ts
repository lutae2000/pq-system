import { apiClient } from "@/lib/http/apiClient";
import { apiRequest } from "@/lib/http/apiRequest";
import type { ServicePerformanceWorkType } from "./domain/workType";

const SERVICE_PERFORMANCES_API = "/pq/service-performance-management";

export const SERVICE_PERFORMANCE_PAGE_SIZE = 100;
export const SERVICE_PERFORMANCE_ATTACHMENT_OWNER_TYPE = "SERVICE_PERFORMANCE";
export const SERVICE_PERFORMANCE_ATTACHMENT_TYPE = "EVIDENCE";

export type ServicePerformanceRecord = {
  id: number;
  clientCode: string;
  clientName: string | null;
  amountReflectedEvaluationScore: number | null;
  fieldName: string;
  siteName: string;
  evaluationDate: string;
  serviceAmount: number | null;
  evaluationScore: number | null;
  remark: string | null;
  createdAt: string | null;
  createdId: string | null;
  lastChangedAt: string | null;
  lastChangedId: string | null;
};

export type ServicePerformancePageResponse = {
  content: ServicePerformanceRecord[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first?: boolean;
  last?: boolean;
};

export type ServicePerformanceSearchParams = {
  keyword: string;
  clientCode: string;
  fieldName: string;
  siteName: string;
  referenceDate: string;
  periodType: "3" | "5" | "ALL";
  page: number;
  size: number;
};

export type ServicePerformanceRequest = {
  clientCode: string;
  fieldName: string;
  siteName: string;
  evaluationDate: string;
  serviceAmount: number | null;
  evaluationScore: number | null;
  remark: string | null;
};

const normalizeQueryValue = (value: string | number | null | undefined) => {
  if (value === undefined || value === null || value === "" || value === "All") {
    return undefined;
  }
  return value;
};

const normalizeDateQueryValue = (value: string | null | undefined) => {
  const normalized = String(value ?? "")
    .trim()
    .replaceAll("-", "")
    .slice(0, 8);
  return normalized.length === 8 ? normalized : undefined;
};

export async function listServicePerformances(params: ServicePerformanceSearchParams): Promise<ServicePerformancePageResponse> {
  return apiRequest(
    apiClient.get<ServicePerformancePageResponse>(SERVICE_PERFORMANCES_API, {
      params: {
        clientCode: normalizeQueryValue(params.clientCode.trim()),
        referenceDate: normalizeDateQueryValue(params.referenceDate),
        fieldName: normalizeQueryValue(params.fieldName.trim()),
        keyword: normalizeQueryValue(params.keyword.trim()),
        page: Math.max(0, Math.trunc(params.page)),
        periodType: normalizeQueryValue(params.periodType),
        size: Math.max(1, Math.trunc(params.size)),
        siteName: normalizeQueryValue(params.siteName.trim()),
      },
    }),
    "용역 수행성과 목록을 불러오지 못했습니다.",
  );
}

export async function getServicePerformance(id: number): Promise<ServicePerformanceRecord> {
  return apiRequest(
    apiClient.get<ServicePerformanceRecord>(`${SERVICE_PERFORMANCES_API}/${encodeURIComponent(String(id))}`),
    "용역 수행성과 정보를 불러오지 못했습니다.",
  );
}

export async function createServicePerformance(requestBody: ServicePerformanceRequest): Promise<ServicePerformanceRecord> {
  return apiRequest(
    apiClient.post<ServicePerformanceRecord>(SERVICE_PERFORMANCES_API, requestBody),
    "용역 수행성과 정보를 저장하지 못했습니다.",
  );
}

export async function updateServicePerformance(id: number, requestBody: ServicePerformanceRequest): Promise<ServicePerformanceRecord> {
  return apiRequest(
    apiClient.put<ServicePerformanceRecord>(`${SERVICE_PERFORMANCES_API}/${encodeURIComponent(String(id))}`, requestBody),
    "용역 수행성과 정보를 저장하지 못했습니다.",
  );
}

export async function deleteServicePerformance(id: number): Promise<void> {
  await apiRequest(
    apiClient.delete(`${SERVICE_PERFORMANCES_API}/${encodeURIComponent(String(id))}`),
    "용역 수행성과 정보를 삭제하지 못했습니다.",
  );
}

export type ServicePerformanceImportRow = {
  constructionNo: string;
  client: string;
  serviceName: string;
  serviceCategory: string;
  detailField: string;
  serviceFeeThousand: number | null;
  serviceStartDate: string;
  serviceEndDate: string;
  shareRate: number | null;
  serviceAmountMillion: number | null;
  score: number | null;
  evaluationEndDate: string;
};

export type ServicePerformanceImportRecord = ServicePerformanceImportRow & {
  id: number;
  workType: ServicePerformanceWorkType | null;
  uploadedAt: string | null;
  uploadedBy: string | null;
};
export type ServicePerformanceImportPage = {
  content: ServicePerformanceImportRecord[];
  totalElements: number;
  page: number;
  size: number;
  totalPages: number;
};

export type ServicePerformanceLatestUpload = {
  workType: ServicePerformanceWorkType;
  uploadedAt: string | null;
  uploadedBy: string | null;
  uploadedByName: string | null;
};

export type ServicePerformanceImportFilters = {
  workType: ServicePerformanceWorkType | "";
  client: string;
  serviceName: string;
  serviceCategory: string;
  detailField: string;
  evaluationEndDateFrom: string;
  evaluationEndDateTo: string;
};

export async function listImportedServicePerformances(page: number, size: number,
  filters: ServicePerformanceImportFilters): Promise<ServicePerformanceImportPage> {
  return apiRequest(apiClient.get<ServicePerformanceImportPage>(`${SERVICE_PERFORMANCES_API}/imported`,
    { params: { page, size, ...filters, workType: filters.workType || undefined,
      evaluationEndDateFrom: normalizeDateQueryValue(filters.evaluationEndDateFrom),
      evaluationEndDateTo: normalizeDateQueryValue(filters.evaluationEndDateTo) } }),
    "용역 수행성과 목록을 불러오지 못했습니다.");
}

export async function replaceImportedServicePerformances(
  workType: ServicePerformanceWorkType,
  rows: ServicePerformanceImportRow[],
): Promise<number> {
  return apiRequest(apiClient.post<number>(`${SERVICE_PERFORMANCES_API}/import`, rows, { params: { workType } }),
    "용역 수행성과 엑셀 등록에 실패했습니다.");
}

export function listLatestServicePerformanceUploads() {
  return apiRequest(
    apiClient.get<ServicePerformanceLatestUpload[]>(`${SERVICE_PERFORMANCES_API}/imports/latest`),
    "업무 구분별 업로드 정보를 불러오지 못했습니다.",
  );
}
