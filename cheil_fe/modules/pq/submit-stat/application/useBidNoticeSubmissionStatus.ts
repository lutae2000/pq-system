import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { useDepartmentOptions } from "@/modules/common/reference/useReferenceOptions";
import { bidNoticeQueryKeys } from "@/modules/pq/bid-notice/application/queryKeys";
import { BID_NOTICE_PAGE_SIZE } from "@/modules/pq/bid-notice/bidNoticeApi";
import { listBidNoticeSubmissionCounts, listBidNoticeSubmissionDetails, listClientSubmissionCounts, listClientSubmissionExportRows } from "../api";
import type { ClientSubmissionFilters, SubmissionDetailFilters, SubmissionStatusFilters } from "../domain/submissionStatus";

export function useSubmissionDepartmentOptions(enabled: boolean) {
  const { options, isPending, error } = useDepartmentOptions({}, { enabled });
  return useMemo(() => {
    const displayOptions = options.map(({ value, label }) => ({
      value,
      label: label.replaceAll("사업부", "").trim() || value,
    }));
    return {
      options: displayOptions,
      labelByValue: Object.fromEntries(displayOptions.map(({ value, label }) => [value, label])),
      isPending,
      error,
    };
  }, [options, isPending, error]);
}

export function useBidNoticeSubmissionStatus(filters: SubmissionStatusFilters, revision: number, enabled: boolean) {
  return useQuery({
    queryKey: [...bidNoticeQueryKeys.submissionStatus, filters, revision],
    queryFn: () => listBidNoticeSubmissionCounts(filters),
    enabled,
  });
}

export function useClientSubmissionStatus(filters: ClientSubmissionFilters, revision: number, enabled: boolean) {
  return useQuery({
    queryKey: [...bidNoticeQueryKeys.submissionStatus, "by-client", filters, revision],
    queryFn: () => listClientSubmissionCounts(filters),
    enabled,
  });
}

export function loadBidNoticeSubmissionDetailsForExport(filters: SubmissionDetailFilters) {
  return loadSubmissionRows((page, size) => listBidNoticeSubmissionDetails(filters, page, size));
}

export function loadClientSubmissionRowsForExport(filters: ClientSubmissionFilters) {
  return loadSubmissionRows((page, size) => listClientSubmissionExportRows(filters, page, size));
}

async function loadSubmissionRows(loadPage: (page: number, size: number) => ReturnType<typeof listBidNoticeSubmissionDetails>) {
  const firstPage = await loadPage(0, BID_NOTICE_PAGE_SIZE);
  const notices = [...firstPage.content];
  for (let page = 1; page < firstPage.totalPages; page += 1) {
    const result = await loadPage(page, BID_NOTICE_PAGE_SIZE);
    notices.push(...result.content);
  }

  if (new Set(notices.map((notice) => notice.bidSeq)).size !== firstPage.totalElements || notices.length !== firstPage.totalElements) {
    throw new Error("다운로드 중 제출 목록이 변경되었습니다. 다시 시도해 주세요.");
  }
  return notices;
}

export function useBidNoticeSubmissionDetails(filters: SubmissionDetailFilters, page: number, size: number, enabled: boolean) {
  return useQuery({
    queryKey: [...bidNoticeQueryKeys.submissionStatus, "details", filters, page, size],
    queryFn: () => listBidNoticeSubmissionDetails(filters, page, size),
    enabled,
    placeholderData: keepPreviousData,
    refetchOnMount: "always",
  });
}
