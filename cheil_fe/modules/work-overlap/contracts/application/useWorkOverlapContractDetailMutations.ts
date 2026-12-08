import { useMutation, useQueryClient } from "@tanstack/react-query";

import { noticeQueryKeys } from "@/modules/system/notices/application/queryKeys";
import {
  createWorkOverlapContractEngineer,
  deleteWorkOverlapContractEngineer,
  deleteWorkOverlapContractEngineerHistory,
  deleteWorkOverlapSuspension,
  saveWorkOverlapSuspension,
  updateWorkOverlapContractEngineer,
  type WorkOverlapContractEngineerChangeRequest,
  type WorkOverlapContractEngineerHistoryRecord,
  type WorkOverlapContractEngineerRecord,
  type WorkOverlapContractEngineerRequest,
  type WorkOverlapSuspension,
  type WorkOverlapSuspensionInput,
} from "@/modules/work-overlap/contracts/api";
import { workOverlapContractQueryKeys } from "@/modules/work-overlap/contracts/application/queryKeys";
import { invalidateOverlapEligibility } from "./invalidateOverlapEligibility";

export function useWorkOverlapContractDetailMutations({
  canCreate,
  canDelete,
  canUpdate,
  contractNo,
  onEngineerDeleted,
  onEngineerSaved,
  onEngineerUpdated,
  onHistoryDeleted,
  onPeriodHistoryDeleted,
}: {
  canCreate: boolean;
  canDelete: boolean;
  canUpdate: boolean;
  contractNo: string;
  onEngineerDeleted: () => void;
  onEngineerSaved: (row: WorkOverlapContractEngineerRecord) => void;
  onEngineerUpdated: () => void;
  onHistoryDeleted: () => void;
  onPeriodHistoryDeleted: () => void;
}) {
  const queryClient = useQueryClient();
  const invalidateSuspensionData = () => Promise.all([
    queryClient.invalidateQueries({
      queryKey: workOverlapContractQueryKeys.all,
      predicate: (query) => query.queryKey[1] !== "detail",
    }),
    queryClient.invalidateQueries({ queryKey: noticeQueryKeys.dashboard() }),
    invalidateOverlapEligibility(queryClient),
  ]);
  const invalidateEngineerData = () =>
    Promise.all([
      queryClient.invalidateQueries({
        queryKey: workOverlapContractQueryKeys.engineers(contractNo),
      }),
      queryClient.invalidateQueries({
        queryKey: workOverlapContractQueryKeys.engineerHistories(contractNo),
      }),
      queryClient.invalidateQueries({ queryKey: noticeQueryKeys.dashboard() }),
    ]);

  const createEngineerMutation = useMutation({
    mutationFn: ({ row, requestBody }: { row: WorkOverlapContractEngineerRecord; requestBody: WorkOverlapContractEngineerRequest }) => {
      if (!canCreate) throw new Error("참여기술인 등록 권한이 없습니다.");
      if (!contractNo) throw new Error("업무중복도 계약 저장 후 참여기술인을 등록할 수 있습니다.");
      if (!row.engineerId?.trim()) throw new Error("이름은 필수입니다.");
      return createWorkOverlapContractEngineer(contractNo, requestBody);
    },
    onSuccess: (_saved, { row }) => { onEngineerSaved(row); void invalidateEngineerData(); },
  });
  const updateEngineerMutation = useMutation({
    mutationFn: ({ engineerId, sequenceNo, requestBody }: { engineerId: string; sequenceNo: number | null; requestBody: WorkOverlapContractEngineerChangeRequest }) => {
      if (!canUpdate) throw new Error("참여기술인 수정 권한이 없습니다.");
      if (!contractNo || !engineerId) throw new Error("수정할 참여기술인을 선택해 주세요.");
      return updateWorkOverlapContractEngineer(contractNo, engineerId, sequenceNo, requestBody);
    },
    onSuccess: () => { onEngineerUpdated(); void invalidateEngineerData(); },
  });
  const deleteEngineerMutation = useMutation({
    mutationFn: (target: WorkOverlapContractEngineerRecord) => {
      if (!canDelete) throw new Error("참여기술인 삭제 권한이 없습니다.");
      if (!contractNo || !target.engineerId) throw new Error("삭제할 참여기술인을 선택해 주세요.");
      return deleteWorkOverlapContractEngineer(contractNo, target.engineerId, target.sequenceNo);
    },
    onSuccess: () => { onEngineerDeleted(); void invalidateEngineerData(); },
  });
  const deleteHistoryMutation = useMutation({
    mutationFn: (target: WorkOverlapContractEngineerHistoryRecord) => {
      if (!canDelete) throw new Error("참여기술인 변경이력 삭제 권한이 없습니다.");
      if (!contractNo) throw new Error("업무중복도 계약 저장 후 변경이력을 삭제할 수 있습니다.");
      return deleteWorkOverlapContractEngineerHistory(contractNo, target.id);
    },
    onSuccess: () => { onHistoryDeleted(); void invalidateEngineerData(); },
  });
  const savePeriodHistoryMutation = useMutation({
    mutationFn: ({ input, id }: { input: WorkOverlapSuspensionInput; id?: number }) => {
      if (!contractNo || !(id === undefined ? canCreate : canUpdate)) {
        throw new Error("기간정보 변경이력을 저장할 수 없습니다.");
      }
      return saveWorkOverlapSuspension(contractNo, input, id);
    },
    onSuccess: invalidateSuspensionData,
  });
  const deletePeriodHistoryMutation = useMutation({
    mutationFn: (target: WorkOverlapSuspension) => {
      if (!canDelete) throw new Error("기간정보 변경이력 삭제 권한이 없습니다.");
      if (!contractNo) throw new Error("업무중복도 계약 저장 후 기간정보 변경이력을 삭제할 수 있습니다.");
      return deleteWorkOverlapSuspension(contractNo, target.id);
    },
    onSuccess: () => {
      onPeriodHistoryDeleted();
      return invalidateSuspensionData();
    },
  });

  return { createEngineerMutation, deleteEngineerMutation, deleteHistoryMutation, deletePeriodHistoryMutation, savePeriodHistoryMutation, updateEngineerMutation };
}
