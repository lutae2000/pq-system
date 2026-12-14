"use client";

import { DateRangeField } from "@/components/common/DateRangeField";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import CheckCircleOutlineOutlinedIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import MonetizationOnOutlinedIcon from "@mui/icons-material/MonetizationOnOutlined";
import PauseCircleOutlineOutlinedIcon from "@mui/icons-material/PauseCircleOutlineOutlined";
import HighlightOffOutlinedIcon from "@mui/icons-material/HighlightOffOutlined";
import TrendingUpOutlinedIcon from "@mui/icons-material/TrendingUpOutlined";
import { Alert, Box, Button, Card, CardContent, Chip, MenuItem, Stack, TextField, Typography } from "@mui/material";
import type { GridColDef, GridPaginationModel, GridRenderCellParams, GridRowParams } from "@mui/x-data-grid";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { AutoCompleteField } from "@/components/common/AutoCompleteField";

import { ConfirmActionDialog, ConfirmDeleteDialog } from "@/components/common/ConfirmActionDialog";
import { EnterpriseDataGrid } from "@/components/common/EnterpriseDataGrid";
import { standardFieldSx } from "@/components/common/FormControls";
import { useTabQueryEnabled } from "@/components/layout/TabActivityContext";
import { PageHeader } from "@/components/common/PageHeader";
import { NotificationPreferenceButton } from "@/components/common/NotificationPreferenceButton";
import { SearchPanel } from "@/components/common/SearchPanel";
import { todayLocalDate } from "@/modules/common/formatters";
import { useAppSnackbar } from "@/lib/providers/AppSnackbarProvider";
import { useCurrentMenuPermission } from "@/lib/permissions/useCurrentMenuPermission";
import {
  WORK_OVERLAP_CONTRACT_PAGE_SIZE,
  type WorkOverlapContractEngineerCandidate,
  type WorkOverlapContractPageResponse,
  type WorkOverlapContractRecord,
  type WorkOverlapContractSearchParams,
  type WorkOverlapContractSummaryParams,
  type WorkOverlapContractSummaryResponse,
} from "@/modules/work-overlap/contracts/api";
import { useWorkOverlapContractMutations } from "@/modules/work-overlap/contracts/application/useWorkOverlapContractMutations";
import { useWorkOverlapContractQueries } from "@/modules/work-overlap/contracts/application/useWorkOverlapContractQueries";
import { WorkOverlapContractStatusChip } from "@/modules/work-overlap/contracts/presentation/WorkOverlapContractStatusChip";
import type { WorkOverlapContractSavePayload } from "@/modules/work-overlap/contracts/WorkOverlapContractDetailDialog";
import {
  defaultWorkOverlapContractRecord,
  displayText,
  formatDateText,
  formatNumberText,
  toWorkOverlapContractRequest,
  workOverlapServiceTypeOptions,
} from "@/modules/work-overlap/contracts/workOverlapContractForm";

const WorkOverlapContractDetailDialog = dynamic(
  () => import("@/modules/work-overlap/contracts/WorkOverlapContractDetailDialog").then((module) => module.WorkOverlapContractDetailDialog),
  { ssr: false },
);

const WORK_OVERLAP_CONTRACT_PATH = "/work-overlap/contracts";
const CONTRACT_NO_PARAM = "contractNo";

function WorkOverlapContractDetailLink({ enabled, onOpen }: { enabled: boolean; onOpen: (contractNo: string) => void }) {
  const linkedContractNo = useSearchParams().get(CONTRACT_NO_PARAM);

  useEffect(() => {
    if (!enabled || !linkedContractNo?.trim()) return;

    const url = new URL(window.location.href);
    if (url.pathname !== WORK_OVERLAP_CONTRACT_PATH || url.searchParams.get(CONTRACT_NO_PARAM) !== linkedContractNo) return;
    url.searchParams.delete(CONTRACT_NO_PARAM);
    window.history.replaceState(null, "", url);
    onOpen(linkedContractNo);
  }, [enabled, linkedContractNo, onOpen]);

  return null;
}

type WorkOverlapContractFilters = Omit<WorkOverlapContractSearchParams, "page" | "size" | "referenceDate"> & {
  cemsRegistered: "" | "true" | "false";
};

const EMPTY_ROWS: WorkOverlapContractRecord[] = [];
const PAGE_SIZE_OPTIONS = [25, 50, WORK_OVERLAP_CONTRACT_PAGE_SIZE];

const DEFAULT_FILTERS: WorkOverlapContractFilters = {
  clientName: "",
  engineerName: "",
  constructionStartDateFrom: "",
  constructionStartDateTo: "",
  cemsRegistered: "",
  participateListDocument: "",
  performanceCertification: "",
  status: "",
  keyword: "",
  serviceType: "",
};

const RECEIPT_STATUS_OPTIONS = [
  { label: "전체", value: "" },
  { label: "수령", value: "true" },
  { label: "미수령", value: "false" },
];

const CEMS_REGISTRATION_OPTIONS = [
  { label: "전체", value: "" },
  { label: "등록", value: "true" },
  { label: "미등록", value: "false" },
];

const STATUS_OPTIONS = [
  { label: "전체", value: "" },
  { label: "진행", value: "progress" },
  { label: "완료", value: "completed" },
  { label: "중지", value: "stopped" },
];
const emptyPage = (page: number, size: number): WorkOverlapContractPageResponse => ({
  content: EMPTY_ROWS,
  page,
  size,
  totalElements: 0,
  totalPages: 0,
});

const engineerOptionLabel = (engineer: WorkOverlapContractEngineerCandidate | string) => {
  if (typeof engineer === "string") {
    return engineer;
  }
  return engineer.name ? `${engineer.name} (${engineer.engineerId})` : engineer.engineerId;
};

const EMPTY_SUMMARY: WorkOverlapContractSummaryResponse = {
  completedCount: 0,
  contractAmount: 0,
  contractCount: 0,
  progressCount: 0,
  processedCount: 0,
  unprocessedCount: 0,
  stoppedCount: 0,
};

const SUMMARY_ITEMS = [
  {
    key: "progress",
    label: "진행중",
    note: "현재 진행 중인 계약",
    color: "primary.main",
    icon: TrendingUpOutlinedIcon,
  },
  {
    key: "completed",
    label: "완료",
    note: "준공이 완료된 계약",
    color: "success.main",
    icon: CheckCircleOutlineOutlinedIcon,
  },
  {
    key: "stopped",
    label: "중지",
    note: "중지 기간에 있는 계약",
    color: "warning.main",
    icon: PauseCircleOutlineOutlinedIcon,
  },
  {
    key: "count",
    label: "계약건수",
    note: "조회된 계약의 총 건수",
    color: "info.main",
    icon: FactCheckOutlinedIcon,
  },
  {
    key: "amount",
    label: "계약금액",
    note: "조회된 계약의 총 금액",
    color: "secondary.main",
    icon: MonetizationOnOutlinedIcon,
  },
  {
    key: "processed",
    label: "처리완료",
    note: "실적증명, 참여명단, CEMS 모두 승인된 건수",
    color: "success.main",
    icon: CheckCircleOutlineOutlinedIcon,
  },
  {
    key: "unprocessed",
    label: "미처리",
    note: "처리가 완료되지 않은 건수",
    color: "error.main",
    icon: HighlightOffOutlinedIcon,
  },
] as const;

function renderReceiptChip(received: boolean) {
  return (
    <Chip
      color={received ? "success" : "default"}
      label={received ? "수령" : "미수령"}
      size="small"
      variant={received ? "filled" : "outlined"}
    />
  );
}

function renderCemsChip(registered: boolean) {
  return (
    <Chip
      color={registered ? "success" : "default"}
      label={registered ? "등록" : "미등록"}
      size="small"
      variant={registered ? "filled" : "outlined"}
    />
  );
}

export function WorkOverlapContractManagementPage() {
  const { canCreate, canDelete, canRead, canUpdate } = useCurrentMenuPermission();
  const tabQueryEnabled = useTabQueryEnabled(canRead);
  const { showError, showSuccess } = useAppSnackbar();

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(DEFAULT_FILTERS);
  const [engineerKeyword, setEngineerKeyword] = useState("");
  const [debouncedEngineerKeyword, setDebouncedEngineerKeyword] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(WORK_OVERLAP_CONTRACT_PAGE_SIZE);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogSeed, setDialogSeed] = useState(0);
  const [editingRecord, setEditingRecord] = useState<WorkOverlapContractRecord | null>(null);
  const [pendingSave, setPendingSave] = useState<WorkOverlapContractSavePayload | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WorkOverlapContractRecord | null>(null);

  const referenceDate = todayLocalDate();
  const searchParams = useMemo<WorkOverlapContractSearchParams>(
    () => ({
      ...appliedFilters,
      referenceDate,
      page,
      size: pageSize,
    }),
    [appliedFilters, page, pageSize, referenceDate],
  );

  useEffect(() => {
    const timeoutId = window.setTimeout(() => setDebouncedEngineerKeyword(engineerKeyword.trim()), 250);
    return () => window.clearTimeout(timeoutId);
  }, [engineerKeyword]);

  const pageDataPlaceholder = emptyPage(page, pageSize);
  const summaryParams = useMemo<WorkOverlapContractSummaryParams>(
    () => ({
      clientName: appliedFilters.clientName,
      engineerName: appliedFilters.engineerName,
      constructionStartDateFrom: appliedFilters.constructionStartDateFrom,
      constructionStartDateTo: appliedFilters.constructionStartDateTo,
      cemsRegistered: appliedFilters.cemsRegistered,
      participateListDocument: appliedFilters.participateListDocument,
      performanceCertification: appliedFilters.performanceCertification,
      keyword: appliedFilters.keyword,
      referenceDate,
      status: appliedFilters.status,
      serviceType: appliedFilters.serviceType,
    }),
    [appliedFilters, referenceDate],
  );

  const { contractsQuery, departmentsQuery, engineerCandidatesQuery, summaryQuery } = useWorkOverlapContractQueries({
    enabled: tabQueryEnabled,
    engineerKeyword: debouncedEngineerKeyword,
    searchParams,
    summaryParams,
  });
  const departmentLabels = departmentsQuery.data?.labelByValue;
  const engineerOptions = useMemo(() => engineerCandidatesQuery.data ?? [], [engineerCandidatesQuery.data]);
  const pageData = contractsQuery.data ?? pageDataPlaceholder;

  const pageSummary = summaryQuery.data ?? EMPTY_SUMMARY;

  const getSummaryValue = (key: (typeof SUMMARY_ITEMS)[number]["key"]) => {
    switch (key) {
      case "progress":
        return pageSummary.progressCount.toLocaleString("ko-KR");
      case "completed":
        return pageSummary.completedCount.toLocaleString("ko-KR");
      case "stopped":
        return pageSummary.stoppedCount.toLocaleString("ko-KR");
      case "count":
        return pageSummary.contractCount.toLocaleString("ko-KR");
      case "amount":
        return formatNumberText(pageSummary.contractAmount);
      case "processed":
        return pageSummary.processedCount.toLocaleString("ko-KR");
      case "unprocessed":
        return pageSummary.unprocessedCount.toLocaleString("ko-KR");
      default:
        return "";
    }
  };

  const columns = useMemo<GridColDef<WorkOverlapContractRecord>[]>(() => [
    {
      field: "status",
      headerName: "상태",
      width: 70,
      align: "center",
      headerAlign: "center",
      renderCell: ({ row }: GridRenderCellParams<WorkOverlapContractRecord>) => (
        <WorkOverlapContractStatusChip contract={row} referenceDate={referenceDate} />
      ),
    },
    { field: "contractNo", headerName: "관리번호", width: 100, align: "center", headerAlign: "center", valueGetter: (_value, row) => displayText(row.contractNo) },
    { field: "serviceType", headerName: "구분", width: 50, align: "center", headerAlign: "center", valueGetter: (_value, row) => displayText(row.serviceType) },
    { field: "clientName", headerName: "발주처", minWidth: 170, flex: 0.8, align: "center", headerAlign: "center", valueGetter: (_value, row) => displayText(row.clientName) },
    {
      field: "publicContractYn",
      headerName: "공개계약",
      width: 75,
      align: "center",
      headerAlign: "center",
      renderCell: ({ row }: GridRenderCellParams<WorkOverlapContractRecord>) => (
        <Chip color={row.publicContractYn ? "success" : "error"} label={row.publicContractYn ? "공개" : "미공개"} size="small" variant={row.publicContractYn ? "filled" : "outlined"} />
      ),
    },
    {
      field: "cemsRegistered",
      headerName: "CEMS 등록여부",
      width: 100,
      align: "center",
      headerAlign: "center",
      renderCell: ({ row }: GridRenderCellParams<WorkOverlapContractRecord>) => renderCemsChip(row.cemsRegistered),
    },
    { field: "serviceName", headerName: "용역명", minWidth: 300, flex: 1.4, valueGetter: (_value, row) => displayText(row.serviceName) },
    {
      field: "constructionStartDate",
      headerName: "착수일",
      width: 105,
      align: "center",
      headerAlign: "center",
      valueGetter: (_value, row) => formatDateText(row.constructionStartDate),
    },
    {
      field: "constructionCompleteDate",
      headerName: "준공일",
      width: 105,
      align: "center",
      headerAlign: "center",
      valueGetter: (_value, row) => formatDateText(row.constructionCompleteDate),
    },
    {
      field: "managementServiceCompleteDate",
      headerName: "관리용역 준공일",
      width: 115,
      align: "center",
      headerAlign: "center",
      valueGetter: (_value, row) => formatDateText(row.managementServiceCompleteDate),
    },
    {
      field: "constructionStopFromDate",
      headerName: "중지일",
      width: 105,
      align: "center",
      headerAlign: "center",
      valueGetter: (_value, row) => formatDateText(row.constructionStopFromDate),
    },
    {
      field: "constructionStopToDate",
      headerName: "중지종료일",
      width: 105,
      align: "center",
      headerAlign: "center",
      valueGetter: (_value, row) => formatDateText(row.constructionStopToDate),
    },
    {
      field: "remainingDays",
      headerName: "잔여일",
      type: "number",
      width: 90,
      align: "center",
      headerAlign: "center",
      valueGetter: (_value, row) => row.remainDate ?? null,
      valueFormatter: (value: number | null) => value == null ? "-" : String(value),
    },
    { field: "contractAmount", headerName: "계약금액", width: 135, align: "right", headerAlign: "center", valueFormatter: (value) => formatNumberText(value as number | null) },
    { field: "shareAmount", headerName: "지분금액", width: 135, align: "right", headerAlign: "center", valueFormatter: (value) => formatNumberText(value as number | null) },
    { field: "jointContractRatio", headerName: "공동도급비율", width: 120, align: "center", headerAlign: "center", valueGetter: (_value, row) => displayText(row.jointContractRatio) },
    { field: "remark", headerName: "비고", minWidth: 180, flex: 0.8, valueGetter: (_value, row) => displayText(row.remark) },
    {
      field: "performanceCertification",
      headerName: "실적증명",
      width: 105,
      align: "center",
      headerAlign: "center",
      renderCell: ({ row }: GridRenderCellParams<WorkOverlapContractRecord>) => renderReceiptChip(row.performanceCertification),
    },
    {
      field: "participateListDocument",
      headerName: "참여명단",
      width: 105,
      align: "center",
      headerAlign: "center",
      renderCell: ({ row }: GridRenderCellParams<WorkOverlapContractRecord>) => renderReceiptChip(row.participateListDocument),
    },
    {
      field: "cemsConfirm",
      headerName: "CEMS 승인 여부",
      width: 120,
      align: "center",
      headerAlign: "center",
      renderCell: ({ row }: GridRenderCellParams<WorkOverlapContractRecord>) => (
        <Chip
          color={row.cemsConfirm ? "success" : "default"}
          label={row.cemsConfirm ? "승인" : "미승인"}
          size="small"
          variant={row.cemsConfirm ? "filled" : "outlined"}
        />
      ),
    },
    {
      field: "supervisingDepartmentCode",
      headerName: "주관부서",
      minWidth: 120,
      align: "center",
      headerAlign: "center",
      valueGetter: (_value, row) => departmentLabels?.[row.supervisingDepartmentCode ?? ""] ?? "",
    },
  ], [departmentLabels, referenceDate]);
  const openEditDialog = useCallback((record: WorkOverlapContractRecord) => {
    setEditingRecord(record);
    setDialogSeed((current) => current + 1);
    setDialogOpen(true);
  }, []);

  const { deleteMutation, loadDetail, saveMutation } = useWorkOverlapContractMutations({
    canCreate,
    canDelete,
    canUpdate,
    onDetailLoaded: openEditDialog,
    onDeleted: () => {
      setDeleteTarget(null);
      setDialogOpen(false);
      setEditingRecord(null);
      showSuccess("계약 정보를 삭제했습니다.");
    },
    onError: (error, fallback) => {
      setPendingSave(null);
      setDeleteTarget(null);
      showError(error instanceof Error ? error.message : fallback);
    },
    onSaved: (saved) => {
      setEditingRecord(saved);
      setPendingSave(null);
      showSuccess("계약 정보를 저장했습니다.");
    },
    toRequest: (payload) => toWorkOverlapContractRequest(payload.record),
  });
  const paginationModel = useMemo<GridPaginationModel>(() => ({ page, pageSize }), [page, pageSize]);

  const handleSearch = (keyword: string) => {
    setAppliedFilters((current) => ({ ...current, ...filters, keyword }));
    setPage(0);
  };

  const handleReset = () => {
    setFilters(DEFAULT_FILTERS);
    setAppliedFilters(DEFAULT_FILTERS);
    setEngineerKeyword("");
    setPage(0);
  };

  const openNewDialog = () => {
    setEditingRecord(defaultWorkOverlapContractRecord());
    setDialogSeed((current) => current + 1);
    setDialogOpen(true);
  };

  return (
    <Box>
      <PageHeader
        title="업무중복도 계약관리"
        action={canRead ? <NotificationPreferenceButton menuPath={WORK_OVERLAP_CONTRACT_PATH} /> : undefined}
      />
      <Suspense fallback={null}>
        <WorkOverlapContractDetailLink enabled={tabQueryEnabled} onOpen={loadDetail} />
      </Suspense>

      {!canRead ? (
        <Alert severity="warning">업무중복도 계약관리 조회 권한이 없습니다.</Alert>
      ) : (
        <Stack spacing={2}>
          <SearchPanel
            fieldContainerSx={{
              "& > .MuiAutocomplete-root": { flex: "0 1 180px", minWidth: 140, maxWidth: "100%" },
            }}
            keyword={filters.keyword}
            keywordLabel="검색어"
            keywordPlaceholder="계약번호, 용역명, 발주처"
            onKeywordChange={(keyword) => setFilters((current) => ({ ...current, keyword }))}
            onReset={handleReset}
            onSearch={handleSearch}
            resetLabel="초기화"
            searchLabel="조회"
          >
            <TextField
              select
              label="상태"
              onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}
              size="small"
              sx={standardFieldSx}
              value={filters.status}
            >
              {STATUS_OPTIONS.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </TextField>
            <AutoCompleteField
              label="구분"
              onChange={(value) => setFilters((current) => ({ ...current, serviceType: value }))}
              options={workOverlapServiceTypeOptions}
              placeholder="전체"
              sx={standardFieldSx}
              value={filters.serviceType}
            />
            <TextField
              label="발주처"
              onChange={(event) => setFilters((current) => ({ ...current, clientName: event.target.value }))}
              size="small"
              sx={standardFieldSx}
              value={filters.clientName}
            />
            <AutoCompleteField
              freeSolo
              inputValue={filters.engineerName}
              items={engineerOptions}
              label="기술인"
              loading={engineerCandidatesQuery.isFetching}
              mapOption={(engineer) => ({ label: engineerOptionLabel(engineer), value: engineer.name || engineer.engineerId })}
              onChange={(value) => {
                setFilters((current) => ({ ...current, engineerName: value }));
                setEngineerKeyword(value);
              }}
              onInputValueChange={(value) => {
                setFilters((current) => ({ ...current, engineerName: value }));
                setEngineerKeyword(value);
              }}
              sx={standardFieldSx}
              value={filters.engineerName}
            />
            <DateRangeField
              label="계약시작일"
              startLabel="From"
              endLabel="계약시작일 To"
              startValue={filters.constructionStartDateFrom}
              endValue={filters.constructionStartDateTo}
              onStartChange={(value) => setFilters((current) => ({ ...current, constructionStartDateFrom: value }))}
              onEndChange={(value) => setFilters((current) => ({ ...current, constructionStartDateTo: value }))}
              sx={{ alignSelf: "center", minWidth: "min(340px, 100%)" }}
            />
            <TextField
              select
              label="실적증명"
              onChange={(event) => setFilters((current) => ({ ...current, performanceCertification: event.target.value }))}
              size="small"
              sx={standardFieldSx}
              value={filters.performanceCertification}
            >
              {RECEIPT_STATUS_OPTIONS.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="참여명단"
              onChange={(event) => setFilters((current) => ({ ...current, participateListDocument: event.target.value }))}
              size="small"
              sx={standardFieldSx}
              value={filters.participateListDocument}
            >
              {RECEIPT_STATUS_OPTIONS.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="CEMS 등록 여부"
              onChange={(event) => setFilters((current) => ({ ...current, cemsRegistered: event.target.value as WorkOverlapContractFilters["cemsRegistered"] }))}
              size="small"
              sx={standardFieldSx}
              value={filters.cemsRegistered}
            >
              {CEMS_REGISTRATION_OPTIONS.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </TextField>
          </SearchPanel>

          <Box
            sx={{
              display: "flex",
              gap: 1.5,
              overflowX: "auto",
              pb: 0.5,
              whiteSpace: "nowrap",
            }}
          >
            {SUMMARY_ITEMS.map((item) => {
              const Icon = item.icon;
              const isAmount = item.key === "amount";

              return (
                <Card
                  key={item.key}
                  sx={{
                    border: "1px solid",
                    borderColor: "divider",
                    flex: isAmount ? "1.4 1 280px" : "1 1 180px",
                    minWidth: isAmount ? 280 : 180,
                    height: 104,
                  }}
                >
                  <CardContent
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 1,
                      p: 1.25,
                      height: "100%",
                      "&:last-child": { pb: 1.25 },
                    }}
                  >
                    <Box sx={{ minWidth: 0, overflow: "hidden" }}>
                      <Typography color="text.secondary" variant="caption">
                        {item.label}
                      </Typography>
                      <Typography sx={{ mt: 0.25, fontWeight: 900, letterSpacing: 0, lineHeight: 1.1 }} variant={isAmount ? "h5" : "h6"}>
                        {getSummaryValue(item.key)}
                      </Typography>
                      <Typography color="text.secondary" sx={{ mt: 0.25, lineHeight: 1.15, whiteSpace: "pre-line" }} variant="caption">
                        {item.note}
                      </Typography>
                    </Box>
                    <Box
                      sx={{
                        alignItems: "center",
                        bgcolor: item.color,
                        borderRadius: 1.5,
                        color: "common.white",
                        display: "flex",
                        flexShrink: 0,
                        height: 36,
                        justifyContent: "center",
                        width: 36,
                      }}
                    >
                      <Icon fontSize="small" />
                    </Box>
                  </CardContent>
                </Card>
              );
            })}
          </Box>

          <Card>
            <CardContent sx={{ p: 2 }}>
              <Box sx={{ alignItems: "center", display: "flex", justifyContent: "space-between", gap: 1, mb: 1.5 }}>
                <Typography sx={{ fontWeight: 800 }} variant="h6">
                  계약 목록
                </Typography>
                <Stack direction="row" spacing={1}>
                  <Button disabled={!canCreate} onClick={openNewDialog} startIcon={<AddOutlinedIcon />} variant="outlined">
                    신규
                  </Button>
                </Stack>
              </Box>

              <EnterpriseDataGrid<WorkOverlapContractRecord>
                columns={columns}
                getRowId={(row) => row.contractNo}
                loading={contractsQuery.isLoading || contractsQuery.isFetching}
                onPaginationModelChange={(model) => {
                  setPage(model.page);
                  setPageSize(model.pageSize);
                }}
                onRowDoubleClick={(params: GridRowParams<WorkOverlapContractRecord>) => {
                  openEditDialog(params.row);
                }}
                paginationMode="server"
                paginationModel={paginationModel}
                pageSizeOptions={PAGE_SIZE_OPTIONS}
                rowCount={pageData.totalElements}
                rows={pageData.content ?? EMPTY_ROWS}
                showPageNumbers
                showXlsxExportButton
                wrapperMinHeight={640}
                sx={{ height: 640, "& .MuiDataGrid-row:hover": { cursor: "pointer" } }}
              />
            </CardContent>
          </Card>
        </Stack>
      )}

      {dialogOpen ? (
        <WorkOverlapContractDetailDialog
          deleting={deleteMutation.isPending}
          deleteDisabled={!canDelete}
          key={`work-overlap-contract-${dialogSeed}`}
          onClose={() => {
            setDialogOpen(false);
            setEditingRecord(null);
          }}
          onDelete={(record) => setDeleteTarget(record)}
          onSave={setPendingSave}
          open
          record={editingRecord}
          saveDisabled={editingRecord?.contractNo ? !canUpdate : !canCreate}
          saving={saveMutation.isPending}
        />
      ) : null}

      <ConfirmActionDialog
        confirmLabel="저장"
        loading={saveMutation.isPending}
        message="선택한 계약을 저장하시겠습니까?"
        open={Boolean(pendingSave)}
        onClose={() => setPendingSave(null)}
        title="저장 확인"
        onConfirm={() => {
          if (pendingSave) {
            saveMutation.mutate(pendingSave);
          }
        }}
      />

      <ConfirmDeleteDialog
        message="선택한 계약을 삭제하시겠습니까?"
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="삭제 확인"
        onConfirm={() => {
          if (deleteTarget) {
            deleteMutation.mutate(deleteTarget);
          }
        }}
      />

    </Box>
  );
}
