import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import {
  createCompanyPerformance,
  deleteCompanyPerformance,
  getCompanyPerformance,
  updateCompanyPerformance,
  type CompanyPerformanceRecord,
  type CompanyPerformanceUpsertRequest,
} from "@/modules/pq/company-performance/api";
import { companyPerformanceQueryKeys } from "@/modules/pq/company-performance/application/queryKeys";
import { COMPANY_PERFORMANCE_DETAIL_PARAM, COMPANY_PERFORMANCE_PATH } from "@/modules/pq/company-performance/navigation";
import { createTechnologyNotice } from "@/modules/system/notices/api";
import { noticeQueryKeys } from "@/modules/system/notices/application/queryKeys";

export function useInvalidateCompanyPerformanceConstructionKinds(seq: number) {
  const queryClient = useQueryClient();
  return useCallback(
    () => Promise.all([
      queryClient.invalidateQueries({ queryKey: companyPerformanceQueryKeys.constructionKinds(seq) }),
      queryClient.invalidateQueries({ queryKey: companyPerformanceQueryKeys.lists }),
    ]),
    [queryClient, seq],
  );
}

type Params = {
  canCreate: boolean;
  canDelete: boolean;
  canUpdate: boolean;
  draftSeq: number;
  onDeleted: () => void;
  onDetailLoaded: (detail: CompanyPerformanceRecord) => void;
  onError: (error: unknown, fallbackMessage: string) => void;
  onSaved: (saved: CompanyPerformanceRecord) => void;
  onWarning: (message: string) => void;
};

export function useCompanyPerformanceMutations({
  canCreate,
  canDelete,
  canUpdate,
  draftSeq,
  onDeleted,
  onDetailLoaded,
  onError,
  onSaved,
  onWarning,
}: Params) {
  const queryClient = useQueryClient();
  const invalidateList = () => queryClient.invalidateQueries({ queryKey: companyPerformanceQueryKeys.all });

  const { mutate: fetchDetail, isPending: isDetailLoading } = useMutation({ mutationFn: getCompanyPerformance });
  const loadDetail = useCallback((seq: number) => {
    fetchDetail(seq, {
      onSuccess: onDetailLoaded,
      onError: (error) => onError(error, "회사 실적 상세 조회에 실패했습니다."),
    });
  }, [fetchDetail, onDetailLoaded, onError]);

  const saveMutation = useMutation({
    mutationFn: async (requestBody: CompanyPerformanceUpsertRequest) => {
      if (draftSeq && !canUpdate) {
        throw new Error("수정 권한이 없습니다.");
      }
      if (!draftSeq && !canCreate) {
        throw new Error("등록 권한이 없습니다.");
      }
      const created = !draftSeq;
      const saved = created
        ? await createCompanyPerformance(requestBody)
        : await updateCompanyPerformance(draftSeq, requestBody);
      return { created, saved };
    },
    onSuccess: async ({ created, saved }) => {
      await invalidateList();
      onSaved(saved);

      if (created) {
        try {
          await createTechnologyNotice({
            title: "회사 실적 신규 등록",
            content: `${saved.jobName} 회사 실적이 등록되었습니다.`,
            targetPath: `${COMPANY_PERFORMANCE_PATH}?${COMPANY_PERFORMANCE_DETAIL_PARAM}=${saved.seq}`,
            type: "CP",
          });
          await queryClient.invalidateQueries({ queryKey: noticeQueryKeys.all });
        } catch {
          onWarning("회사 실적은 저장되었지만 알림 생성에 실패했습니다.");
        }
      }
    },
    onError: (error) => onError(error, "회사 실적 저장에 실패했습니다."),
  });

  const deleteMutation = useMutation({
    mutationFn: (seq: number) => {
      if (!canDelete) {
        throw new Error("삭제 권한이 없습니다.");
      }
      return deleteCompanyPerformance(seq);
    },
    onSuccess: async () => {
      await invalidateList();
      onDeleted();
    },
    onError: (error) => onError(error, "회사 실적 삭제에 실패했습니다."),
  });

  return { deleteMutation, isDetailLoading, loadDetail, saveMutation };
}
