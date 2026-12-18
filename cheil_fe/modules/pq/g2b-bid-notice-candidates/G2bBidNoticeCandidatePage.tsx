"use client";

import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import OpenInNewOutlinedIcon from "@mui/icons-material/OpenInNewOutlined";
import { Alert, Box, Button, Card, CardContent, Stack, Typography } from "@mui/material";
import type { GridPaginationModel, GridRowSelectionModel } from "@mui/x-data-grid";
import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";

import { PageHeader } from "@/components/common/PageHeader";
import { ConfirmDeleteDialog } from "@/components/common/ConfirmActionDialog";
import { DEFAULT_GRID_PAGE_SIZE } from "@/components/common/EnterpriseDataGrid";
import { NotificationPreferenceButton } from "@/components/common/NotificationPreferenceButton";
import { SearchPanel } from "@/components/common/SearchPanel";
import { useTabQueryEnabled } from "@/components/layout/TabActivityContext";
import { useCurrentMenuPermission } from "@/lib/permissions/useCurrentMenuPermission";
import { useAppSnackbar } from "@/lib/providers/AppSnackbarProvider";
import { useCommonCodeLevel2Options } from "@/modules/common/reference/useReferenceOptions";
import { dateOnly, dateTimeText, formatMoney } from "@/modules/common/formatters";
import { toBidNoticeRecord, toBidNoticeRequest } from "@/modules/pq/bid-notice/application/mapper";
import { createBidNotice, getBidNotice, updateBidNotice, type BidNoticeApiRecord } from "@/modules/pq/bid-notice/bidNoticeApi";
import type { BidNoticeRecord } from "@/modules/pq/bid-notice/bidNotice.types";
import { emptyDraft } from "@/modules/pq/bid-notice/domain/rules";
import {
  getImportedG2bBidNoticeCandidate,
  getImportedG2bBidNoticeCandidateByNoticeNumber,
  markG2bBidNoticeCandidateImported,
  type G2bBidNoticeCandidateSearchParams,
} from "@/modules/pq/g2b-bid-notice-candidates/api";
import { useG2bBidNoticeCandidateQueries, useG2bBidNoticeCandidateSyncStatus } from "@/modules/pq/g2b-bid-notice-candidates/application/useG2bBidNoticeCandidateQueries";
import { useG2bBidNoticeCandidateMutations } from "@/modules/pq/g2b-bid-notice-candidates/application/useG2bBidNoticeCandidateMutations";
import {
  emptyG2bBidNoticeCandidateSearchFilters,
  toG2bBidNoticeCandidateRow,
  type G2bBidNoticeCandidateSearchFilters,
} from "@/modules/pq/g2b-bid-notice-candidates/domain/models";
import { G2bBidNoticeCandidateFilters } from "@/modules/pq/g2b-bid-notice-candidates/presentation/G2bBidNoticeCandidateFilters";
import { G2bBidNoticeCandidateGrid, g2bNoticeKindRowColors } from "@/modules/pq/g2b-bid-notice-candidates/presentation/G2bBidNoticeCandidateGrid";

const G2bBidNoticeCandidateDetailDialog = dynamic(
  () => import("@/modules/pq/g2b-bid-notice-candidates/presentation/G2bBidNoticeCandidateDetailDialog").then((module) => module.G2bBidNoticeCandidateDetailDialog),
  { ssr: false },
);

const BidNoticeDetailDialog = dynamic(
  () => import("@/modules/pq/bid-notice/BidNoticeDetailDialog").then((module) => module.BidNoticeDetailDialog),
  { ssr: false },
);

const bidNoticeChangeFields = [
  ["projectName", "사업명"],
  ["bidClosingDate", "협정서 제출 마감일"],
  ["bidDate", "입찰서 제출 마감일"],
  ["bidSubmissionDate", "개찰일"],
  ["estimateAmount", "설계금액"],
  ["noticeDate", "공고일자"],
  ["pqSubmissionDate", "PQ 제출일자"],
] as const satisfies ReadonlyArray<[keyof BidNoticeRecord, string]>;

const changeValue = (field: keyof BidNoticeRecord, value: BidNoticeRecord[keyof BidNoticeRecord]) =>
  field === "estimateAmount" ? formatMoney(Number(value ?? 0)) : String(value ?? "");

const comparableChangeValue = (field: keyof BidNoticeRecord, value: BidNoticeRecord[keyof BidNoticeRecord]) =>
  field === "estimateAmount"
    ? String(Number(value ?? 0))
    : String(value ?? "").replace(/\s+/g, " ").trim();

const attachmentNames = (attachments: ReadonlyArray<{ fileName?: string | null; originalFilename?: string | null }>) =>
  [...new Set(attachments.map((attachment) => (attachment.fileName ?? attachment.originalFilename ?? "").trim()).filter(Boolean))]
    .sort()
    .join("\n");

const toCandidateBidNoticeDraft = (record: ReturnType<typeof toG2bBidNoticeCandidateRow>): BidNoticeRecord => {
  const amount = Number(record.asignBdgtAmt.replaceAll(",", "")) || 0;

  return {
    ...emptyDraft(),
    g2bBidNtceNo: record.bidNtceNo,
    g2bBidNtceOrd: record.bidNtceOrd,
    bidDate: record.bidDate,
    bidClosingDate: record.agreementSubmissionDeadline,
    bidSubmissionDate: record.opengDt,
    estimateAmount: amount,
    designAmt: amount,
    noticeDate: dateOnly(record.bidNtceDate),
    projectName: record.bidNtceNm,
    pqSubmissionDate: record.pqApplDocRcptDt,
    endDate: dateOnly(record.bidDate),
    startDate: dateOnly(record.bidNtceDate),
  };
};

const normalizeAutoMappingText = (value: string | null | undefined) =>
  (value ?? "").replace(/\s+/g, "").trim().toLowerCase();

const findAutoMappedOptionValue = (
  options: ReadonlyArray<{ label: string; value: string }>,
  sourceValue: string,
  allowPartialMatch = false,
) => {
  const normalizedSource = normalizeAutoMappingText(sourceValue);
  if (!normalizedSource) return "";
  const exactMatch = options.find((option) =>
    [option.label, option.value].some((candidate) => normalizeAutoMappingText(candidate) === normalizedSource),
  );
  if (exactMatch) return exactMatch.value;
  if (!allowPartialMatch) return "";
  return options.find((option) =>
    [option.label, option.value].some((candidate) => {
      const normalizedCandidate = normalizeAutoMappingText(candidate);
      return normalizedCandidate && (normalizedSource.includes(normalizedCandidate) || normalizedCandidate.includes(normalizedSource));
    }),
  )?.value ?? "";
};

export function G2bBidNoticeCandidatePage() {
  const { canCreate, canDelete, canRead, canUpdate } = useCurrentMenuPermission();
  const { showError, showSuccess } = useAppSnackbar();
  const queryEnabled = useTabQueryEnabled(canRead);
  const routeSearchParams = useSearchParams();
  const notificationBidNtceNo = routeSearchParams.get("bidNtceNo")?.trim() ?? "";
  const [draftFilters, setDraftFilters] = useState<G2bBidNoticeCandidateSearchFilters>(() => {
    const filters = emptyG2bBidNoticeCandidateSearchFilters();
    filters.bidNtceNo = notificationBidNtceNo;
    return filters;
  });
  const [appliedFilters, setAppliedFilters] = useState<G2bBidNoticeCandidateSearchFilters>(() => {
    const filters = emptyG2bBidNoticeCandidateSearchFilters();
    filters.bidNtceNo = notificationBidNtceNo;
    return filters;
  });
  const [paginationModel, setPaginationModel] = useState<GridPaginationModel>({ page: 0, pageSize: DEFAULT_GRID_PAGE_SIZE });
  const [detailRecord, setDetailRecord] = useState<ReturnType<typeof toG2bBidNoticeCandidateRow> | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ ids: number[]; detail: boolean } | null>(null);
  const [inputDraft, setInputDraft] = useState<BidNoticeRecord | null>(null);
  const manuallyEditedInputFields = useRef(new Set<keyof BidNoticeRecord>());
  const [inputCandidateId, setInputCandidateId] = useState<number | null>(null);
  const [inputAttachmentOwnerId, setInputAttachmentOwnerId] = useState<number | null>(null);
  const [inputSourceNotice, setInputSourceNotice] = useState<ReturnType<typeof toG2bBidNoticeCandidateRow> | null>(null);
  const [inputChangeSummary, setInputChangeSummary] = useState<ReadonlyArray<{ current: string; label: string; previous: string }>>([]);
  const [inputSourceAttachments, setInputSourceAttachments] = useState<ReturnType<typeof toG2bBidNoticeCandidateRow>["attachments"]>([]);
  const [inputClientSearchHint, setInputClientSearchHint] = useState("");
  const [inputMappingSource, setInputMappingSource] = useState({
    bidMethod: "",
    businessScope: "",
    businessType: "",
    businessField: "",
    orderMethod: "",
  });
  const [rowSelectionModel, setRowSelectionModel] = useState<GridRowSelectionModel>({ ids: new Set(), type: "include" });

  const inputOpen = Boolean(inputDraft);
  const bidMethodOptions = useCommonCodeLevel2Options("ZA", undefined, { enabled: inputOpen });
  const businessFieldOptions = useCommonCodeLevel2Options("DA", undefined, { enabled: inputOpen });
  const orderMethodOptions = useCommonCodeLevel2Options("FA", { useYn: "Y" }, { enabled: inputOpen }, "level2Code");
  const businessTypeOptions = useCommonCodeLevel2Options("CA", undefined, { enabled: inputOpen });
  const businessScopeOptions = useCommonCodeLevel2Options("T2", undefined, { enabled: inputOpen });
  const finalParticipationOptions = useCommonCodeLevel2Options("YA", undefined, { enabled: inputOpen });

  const autoMappedInputFields = useMemo(() => ({
    bidMethod: findAutoMappedOptionValue(bidMethodOptions.options, inputMappingSource.bidMethod, true),
    businessScope: findAutoMappedOptionValue(businessScopeOptions.options, inputMappingSource.businessScope),
    businessType: findAutoMappedOptionValue(businessTypeOptions.options, inputMappingSource.businessType),
    businessField: findAutoMappedOptionValue(businessFieldOptions.options, inputMappingSource.businessField),
    procurementMethod: findAutoMappedOptionValue(orderMethodOptions.options, inputMappingSource.orderMethod),
  }), [
    bidMethodOptions.options,
    businessFieldOptions.options,
    businessScopeOptions.options,
    businessTypeOptions.options,
    inputMappingSource.businessField,
    inputMappingSource.businessScope,
    inputMappingSource.businessType,
    inputMappingSource.bidMethod,
    inputMappingSource.orderMethod,
    orderMethodOptions.options,
  ]);

  useEffect(() => {
    if (!notificationBidNtceNo) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraftFilters((current) => current.bidNtceNo === notificationBidNtceNo ? current : { ...current, bidNtceNo: notificationBidNtceNo });
    setAppliedFilters((current) => current.bidNtceNo === notificationBidNtceNo ? current : { ...current, bidNtceNo: notificationBidNtceNo });
    setPaginationModel((current) => current.page === 0 ? current : { ...current, page: 0 });
  }, [notificationBidNtceNo]);

  useEffect(() => {
    if (!inputDraft || Object.values(autoMappedInputFields).every((value) => !value)) return;
    setInputDraft((current) => {
      if (!current) return current;
      const next = { ...current };
      let changed = false;
      if (!next.bidMethod && autoMappedInputFields.bidMethod && !manuallyEditedInputFields.current.has("bidMethod")) {
        next.bidMethod = autoMappedInputFields.bidMethod;
        changed = true;
      }
      if (!next.businessType && autoMappedInputFields.businessType && !manuallyEditedInputFields.current.has("businessType")) {
        next.businessType = autoMappedInputFields.businessType;
        changed = true;
      }
      if (!next.businessScope && autoMappedInputFields.businessScope && !manuallyEditedInputFields.current.has("businessScope")) {
        next.businessScope = autoMappedInputFields.businessScope;
        changed = true;
      }
      if (!next.businessField && autoMappedInputFields.businessField && !manuallyEditedInputFields.current.has("businessField")) {
        next.businessField = autoMappedInputFields.businessField;
        changed = true;
      }
      if (!next.procurementMethod && autoMappedInputFields.procurementMethod && !manuallyEditedInputFields.current.has("procurementMethod")) {
        next.procurementMethod = autoMappedInputFields.procurementMethod;
        changed = true;
      }
      return changed ? next : current;
    });
  }, [autoMappedInputFields, inputDraft]);

  const saveInput = async ({ candidateId, draft }: { candidateId: number; draft: BidNoticeRecord }): Promise<BidNoticeApiRecord> => {
    const participationOption = finalParticipationOptions.options.find((option) => option.value === draft.finalParticipationStatus);
    const isAbsent = draft.finalParticipationStatus === "N" || participationOption?.label.includes("\uBD88\uCC38") === true;
    if (isAbsent && !draft.reasonOfAbsenceCode.trim()) throw new Error("불참 사유를 선택해주세요.");
    const request = toBidNoticeRequest(draft);
    const saved = draft.seqNo ? await updateBidNotice(draft.seqNo, request) : await createBidNotice(request);
    if (!saved.bidSeq) throw new Error("저장된 공고 식별자를 확인할 수 없습니다.");
    await markG2bBidNoticeCandidateImported(candidateId, saved.bidSeq);
    return saved;
  };
  const { deleteMutation, inputSaveMutation, syncMutation } = useG2bBidNoticeCandidateMutations({
    saveInput,
    onInputSaved: (saved) => { setInputDraft(toBidNoticeRecord(saved)); setInputAttachmentOwnerId(saved.bidSeq ?? null); showSuccess("공고문이 저장되었습니다. 첨부파일을 추가할 수 있습니다."); },
    onDeleted: () => { setRowSelectionModel({ ids: new Set(), type: "include" }); showSuccess("선택한 나라장터 공고를 삭제했습니다."); },
    onSyncCompleted: (result) => showSuccess(result.message || "나라장터 입찰공고 조회가 완료되었습니다."),
    onError: (error) => showError(error instanceof Error ? error.message : "나라장터 공고 요청에 실패했습니다."),
  });
  const searchParams = useMemo<G2bBidNoticeCandidateSearchParams>(
    () => ({ ...appliedFilters, page: paginationModel.page, size: paginationModel.pageSize }),
    [appliedFilters, paginationModel.page, paginationModel.pageSize],
  );
  const candidatesQuery = useG2bBidNoticeCandidateQueries({ enabled: queryEnabled, searchParams });
  const syncStatusQuery = useG2bBidNoticeCandidateSyncStatus(queryEnabled);
  const rows = useMemo(
    () => (candidatesQuery.data?.content ?? []).map(toG2bBidNoticeCandidateRow),
    [candidatesQuery.data?.content],
  );

  const updateFilter = (field: keyof G2bBidNoticeCandidateSearchFilters, value: string | string[]) => {
    setDraftFilters((current) => ({ ...current, [field]: value }));
  };

  const handleSearch = () => {
    const filtersChanged = JSON.stringify(draftFilters) !== JSON.stringify(appliedFilters);
    setAppliedFilters({ ...draftFilters });
    setPaginationModel((current) => ({ ...current, page: 0 }));
    if (!filtersChanged && paginationModel.page === 0) void candidatesQuery.refetch();
  };

  const handleReset = () => {
    const emptyFilters = emptyG2bBidNoticeCandidateSearchFilters();
    setDraftFilters(emptyFilters);
    setAppliedFilters(emptyFilters);
    setPaginationModel((current) => ({ ...current, page: 0 }));
  };

  const handleDeleteSelected = () => {
    const ids = Array.from(rowSelectionModel.ids).map(Number).filter((id) => Number.isFinite(id) && id > 0);
    if (!canDelete || ids.length === 0 || deleteMutation.isPending) return;
    setDeleteTarget({ ids, detail: false });
  };

  const handleDeleteDetailCandidate = () => {
    if (!canDelete || !detailRecord || deleteMutation.isPending) return;
    setDeleteTarget({ ids: [detailRecord.id], detail: true });
  };

  const openDetail = async (row: ReturnType<typeof toG2bBidNoticeCandidateRow>) => {
    const isChangeOrCancel = row.ntceKindNm.includes("변경") || row.ntceKindNm.includes("취소");
    if (!isChangeOrCancel || row.importedBidSeq) {
      setDetailRecord(row);
      return;
    }

    const importedCandidate = await getImportedG2bBidNoticeCandidateByNoticeNumber(row.bidNtceNo).catch(() => null);
    setDetailRecord(importedCandidate ? { ...row, importedBidSeq: importedCandidate.importedBidSeq } : row);
  };

  const openBidNoticeInput = async () => {
    if (!detailRecord) return;
    const canEditImportedNotice = detailRecord.importedBidSeq ? canUpdate : canCreate;
    if (!canEditImportedNotice) {
      showError("공고문 등록 권한이 없습니다.");
      return;
    }
    manuallyEditedInputFields.current.clear();
    setInputSourceAttachments(detailRecord.attachments);
    setInputSourceNotice(detailRecord);
    setInputCandidateId(detailRecord.id);
    setInputAttachmentOwnerId(detailRecord.importedBidSeq);
    setInputClientSearchHint(detailRecord.dminsttNm);
    setInputMappingSource({
      bidMethod: detailRecord.bidMethdNm,
      businessScope: detailRecord.pubPrcrmntMidClsfcNm,
      businessType: detailRecord.pubPrcrmntMidClsfcNm,
      businessField: detailRecord.pubPrcrmntClsfcNm,
      orderMethod: detailRecord.cntrctCnclsMthdNm,
    });
    const candidateDraft = toCandidateBidNoticeDraft(detailRecord);
    const [existingRecord, existingAttachments] = await Promise.all([
      detailRecord.importedBidSeq ? getBidNotice(detailRecord.importedBidSeq) : Promise.resolve(null),
      detailRecord.importedBidSeq
        ? getImportedG2bBidNoticeCandidate(detailRecord.importedBidSeq).catch(() => null)
        : Promise.resolve(null),
    ]);
    const baseDraft = existingRecord ? toBidNoticeRecord(existingRecord) : emptyDraft();
    const mergedDraft = existingRecord ? {
      ...baseDraft,
      g2bBidNtceNo: candidateDraft.g2bBidNtceNo,
      g2bBidNtceOrd: candidateDraft.g2bBidNtceOrd,
      bidClosingDate: candidateDraft.bidClosingDate || baseDraft.bidClosingDate,
      bidDate: candidateDraft.bidDate || baseDraft.bidDate,
      bidSubmissionDate: candidateDraft.bidSubmissionDate || baseDraft.bidSubmissionDate,
      designAmt: candidateDraft.designAmt || baseDraft.designAmt,
      estimateAmount: candidateDraft.estimateAmount || baseDraft.estimateAmount,
      noticeDate: candidateDraft.noticeDate || baseDraft.noticeDate,
      pqSubmissionDate: candidateDraft.pqSubmissionDate || baseDraft.pqSubmissionDate,
      projectName: candidateDraft.projectName || baseDraft.projectName,
    } : candidateDraft;
    const fieldChanges = existingRecord
      ? bidNoticeChangeFields
        .map(([field, label]) => ({
          field,
          current: changeValue(field, mergedDraft[field]),
          label,
          previous: changeValue(field, baseDraft[field]),
        }))
        .filter((change) => comparableChangeValue(change.field, mergedDraft[change.field]) !== comparableChangeValue(change.field, baseDraft[change.field]))
        .map(({ current, label, previous }) => ({ current, label, previous }))
      : [];
    const previousAttachmentNames = attachmentNames(existingAttachments?.attachments ?? []);
    const currentAttachmentNames = attachmentNames(detailRecord.attachments);
    const attachmentChanges = existingRecord && previousAttachmentNames !== currentAttachmentNames
      ? [{ current: currentAttachmentNames, label: "첨부파일", previous: previousAttachmentNames }]
      : [];
    setInputChangeSummary([...fieldChanges, ...attachmentChanges]);
    setInputDraft({
      ...mergedDraft,
      seqNo: existingRecord?.bidSeq ?? 0,
    });
    setDetailRecord(null);
  };

  const updateInputDraft = <K extends keyof BidNoticeRecord>(field: K, value: BidNoticeRecord[K]) => {
    manuallyEditedInputFields.current.add(field);
    setInputDraft((current) => (current ? { ...current, [field]: value } : current));
  };

  const closeInput = () => {
    if (!inputSaveMutation.isPending) {
      setInputDraft(null);
      setInputCandidateId(null);
      setInputAttachmentOwnerId(null);
      setInputSourceNotice(null);
      setInputChangeSummary([]);
      setInputSourceAttachments([]);
      setInputClientSearchHint("");
      setInputMappingSource({ bidMethod: "", businessScope: "", businessType: "", businessField: "", orderMethod: "" });
    }
  };

  return (
    <Box>
      <PageHeader action={<NotificationPreferenceButton menuPath="/pq/g2b-bid-notice-candidates" />} title="공고문(나라장터 연계)" />
      <SearchPanel
        keyword={draftFilters.bidNtceNo}
        keywordLabel="입찰공고번호"
        keywordPlaceholder="입찰공고번호를 입력"
        localKeyword={false}
        onKeywordChange={(value) => updateFilter("bidNtceNo", value)}
        onReset={handleReset}
        onSearch={handleSearch}
        searchDisabled={!canRead}
      >
        <G2bBidNoticeCandidateFilters filters={draftFilters} onChange={updateFilter} />
      </SearchPanel>

      {!canRead ? (
        <Alert severity="warning">공고문 연계 후보 조회 권한이 없습니다.</Alert>
      ) : (
        <Stack spacing={2}>
          <Card>
            <CardContent sx={{ p: 2 }}>
              <Box sx={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: 1, justifyContent: "space-between", mb: 1.5 }}>
                <Box sx={{ alignItems: "baseline", display: "flex", gap: 1.5 }}>
                  <Typography sx={{ fontWeight: 800 }} variant="h6">나라장터 공고 목록</Typography>
                  <Typography color="text.secondary" sx={{ fontSize: 12 }}>
                    조회 기준시간: {dateTimeText(syncStatusQuery.data?.lastSeenAt) || "-"}
                  </Typography>
                </Box>
                <Box sx={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: 1.5, justifyContent: "flex-end" }}>
                  <Box aria-label="공고구분 행 색상 안내" sx={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: 1 }}>
                    {[
                      { color: g2bNoticeKindRowColors.changed.legend, label: "변경공고" },
                      { color: g2bNoticeKindRowColors.cancelled.legend, label: "취소공고" },
                      { color: g2bNoticeKindRowColors.reposted.legend, label: "재공고(이전 입찰번호 존재)" },
                    ].map(({ color, label }) => (
                      <Box key={label} sx={{ alignItems: "center", display: "flex", gap: 0.5, whiteSpace: "nowrap" }}>
                        <Box component="span" sx={{ backgroundColor: color, borderRadius: 0.5, flexShrink: 0, height: 16, width: 24 }} />
                        <Typography color="text.secondary" variant="caption">{label}</Typography>
                      </Box>
                    ))}
                  </Box>
                  <Button
                    component="a"
                    href="https://www.g2b.go.kr/"
                    rel="noreferrer"
                    startIcon={<OpenInNewOutlinedIcon />}
                    target="_blank"
                    variant="outlined"
                  >
                    나라장터 바로가기
                  </Button>
                  <Button
                    disabled={!canRead || syncMutation.isPending}
                    onClick={() => syncMutation.mutate()}
                    variant="outlined"
                  >
                    {syncMutation.isPending ? "나라장터 용역API 조회 중..." : "나라장터 용역API 조회"}
                  </Button>
                  <Button
                    color="error"
                    disabled={!canDelete || rowSelectionModel.ids.size === 0 || deleteMutation.isPending}
                    onClick={handleDeleteSelected}
                    startIcon={<DeleteOutlineOutlinedIcon />}
                    variant="outlined"
                  >
                    선택 삭제
                  </Button>
                </Box>
              </Box>
              <Alert severity="info" sx={{ mb: 1.5 }}>
                <Typography variant="body2">
                  방위사업청, 한국전력공사, 한국수자원공사 등 자체 입찰시스템을 통해 나라장터에 연계하여 운영하는 기관의 경우
                  &quot;나라장터 용역 Open API&quot;에서 제공하지 않고 있습니다
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.5 }}>
                  입찰공고번호가 <strong>R</strong>로 시작하지 않거나 목록에서 찾을 수 없는 공고는 나라장터에서 직접 확인해 주세요
                </Typography>
              </Alert>
              <G2bBidNoticeCandidateGrid
                loading={candidatesQuery.isLoading || candidatesQuery.isFetching}
                onPaginationModelChange={(model) => setPaginationModel(model)}
                paginationModel={paginationModel}
                rowCount={candidatesQuery.data?.totalElements ?? 0}
                rows={rows}
                onRowDoubleClick={(row) => void openDetail(row)}
                onRowSelectionModelChange={setRowSelectionModel}
                rowSelectionModel={rowSelectionModel}
              />
            </CardContent>
          </Card>
        </Stack>
      )}
      {detailRecord ? (
        <G2bBidNoticeCandidateDetailDialog
          open
          record={detailRecord}
          onClose={() => setDetailRecord(null)}
          onDeleteCandidate={canDelete ? handleDeleteDetailCandidate : undefined}
          onEnterBidNoticeInput={(detailRecord.importedBidSeq ? canUpdate : canCreate)
            && (!detailRecord.ntceKindNm.includes("변경") && !detailRecord.ntceKindNm.includes("취소") || Boolean(detailRecord.importedBidSeq))
            ? openBidNoticeInput
            : undefined}
          bidNoticeInputLabel={detailRecord.ntceKindNm.includes("변경") || detailRecord.ntceKindNm.includes("취소") ? "공고문 업데이트" : "공고문 입력"}
        />
      ) : null}
      {inputDraft ? (
        <BidNoticeDetailDialog
          attachmentOwnerId={inputAttachmentOwnerId ?? undefined}
          attachments={{ announcement: [], evaluation: [], guide: [], specification: [], submission: [] }}
          changeSummary={inputChangeSummary}
          clientSearchHint={inputClientSearchHint}
          onClose={closeInput}
          onDeleteRequest={closeInput}
          onFieldChange={updateInputDraft}
          onSave={(draft) => inputCandidateId && inputSaveMutation.mutate({ candidateId: inputCandidateId, draft })}
          open
          record={inputDraft}
          readOnly={false}
          saveDisabled={inputSaveMutation.isPending || (inputDraft.seqNo ? !canUpdate : !canCreate)}
          deleteDisabled
          deferChanges
          sourceAttachments={inputSourceAttachments}
          sourceNotice={inputSourceNotice ?? undefined}
        />
      ) : null}
      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        loading={deleteMutation.isPending}
        message={deleteTarget?.detail ? "현재 나라장터 공고를 삭제하시겠습니까?" : `선택한 ${deleteTarget?.ids.length ?? 0}건의 나라장터 공고를 삭제하시겠습니까?`}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget || !canDelete) return;
          deleteMutation.mutate(deleteTarget.ids, {
            onSuccess: () => {
              if (deleteTarget.detail) setDetailRecord(null);
              setDeleteTarget(null);
            },
          });
        }}
      />
    </Box>
  );
}
