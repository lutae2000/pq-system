"use client";

import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import {
  Box,
  Button,
  Chip,
  Divider,
  MenuItem,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import type { GridColDef, GridPaginationModel } from "@mui/x-data-grid";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";

import { EnterpriseDataGrid } from "@/components/common/EnterpriseDataGrid";
import { ConfirmDeleteDialog } from "@/components/common/ConfirmActionDialog";
import { NotificationPreferenceButton } from "@/components/common/NotificationPreferenceButton";
import { AutoCompleteField } from "@/components/common/AutoCompleteField";
import { DateRangeField } from "@/components/common/DateRangeField";
import { standardFieldSx } from "@/components/common/FormControls";
import { useTabQueryEnabled } from "@/components/layout/TabActivityContext";
import { PageHeader } from "@/components/common/PageHeader";
import { SearchPanel } from "@/components/common/SearchPanel";
import { useCurrentMenuPermission } from "@/lib/permissions/useCurrentMenuPermission";
import { useAppSnackbar } from "@/lib/providers/AppSnackbarProvider";
import { useCommonCodeLevel2Options, useCommonCodeLevel3Options } from "@/modules/common/reference/useReferenceOptions";
import type { CompanyPerformanceCodeOption } from "@/modules/pq/company-performance/CompanyPerformanceDetailDialog";
import {
  COMPANY_PERFORMANCE_PAGE_SIZE,
  type CompanyPerformancePageResponse,
  type CompanyPerformanceRecord,
  type CompanyPerformanceSearchParams,
  type CompanyPerformanceUpsertRequest,
} from "@/modules/pq/company-performance/api";
import { useCompanyPerformanceMutations } from "@/modules/pq/company-performance/application/useCompanyPerformanceMutations";
import { useCompanyPerformanceQueries } from "@/modules/pq/company-performance/application/useCompanyPerformanceQueries";
import { COMPANY_PERFORMANCE_DETAIL_PARAM, COMPANY_PERFORMANCE_PATH } from "@/modules/pq/company-performance/navigation";

const EMPTY_ROWS: CompanyPerformanceRecord[] = [];
const MISSING_CONSTRUCTION_KINDS_COLOR = "#fff3bf";
const CompanyPerformanceDetailDialog = dynamic(
  () => import("@/modules/pq/company-performance/CompanyPerformanceDetailDialog").then((module) => module.CompanyPerformanceDetailDialog),
  { ssr: false },
);

function CompanyPerformanceDetailLink({ enabled, onOpen }: { enabled: boolean; onOpen: (seq: number) => void }) {
  const linkedSeq = useSearchParams().get(COMPANY_PERFORMANCE_DETAIL_PARAM);

  useEffect(() => {
    if (!enabled || !linkedSeq || !/^[1-9]\d*$/.test(linkedSeq)) return;
    const seq = Number(linkedSeq);
    if (!Number.isSafeInteger(seq)) return;

    const url = new URL(window.location.href);
    if (url.searchParams.get(COMPANY_PERFORMANCE_DETAIL_PARAM) !== linkedSeq) return;
    url.searchParams.delete(COMPANY_PERFORMANCE_DETAIL_PARAM);
    window.history.replaceState(null, "", url);
    onOpen(seq);
  }, [enabled, linkedSeq, onOpen]);

  return null;
}

const emptyDraft = (): CompanyPerformanceRecord => ({
  seq: 0,
  jobSeq: null,
  jobName: "",
  jobOwnYn: true,
  generalManagementYn: false,
  contractFromDate: null,
  contractToDate: null,
  jobFinishYn: "",
  stopDate: null,
  summary: "",
  jobType: "",
  jobRatio: "",
  contractAmt: null,
  ownAmt: null,
  orderClient: "",
  remark: "",
  divisionRate: null,
  clientKind: "",
  businessType: "",
  overseeYn: false,
  createdAt: null,
  createdId: null,
  lastChangedAt: null,
  lastChangedId: null,
  hasConstructionKinds: false,
});

const text = (value: string | null | undefined) => value ?? "";
const display = (value: string | null | undefined) => (value?.trim() ? value : "-");
const formatDateDisplay = (value: string | null | undefined) => {
  const normalized = text(value).trim();
  if (!normalized) {
    return "-";
  }
  if (normalized.includes("-")) {
    return normalized;
  }
  if (normalized.length === 8) {
    return `${normalized.slice(0, 4)}-${normalized.slice(4, 6)}-${normalized.slice(6, 8)}`;
  }
  return normalized;
};
const formatMoney = (value: number | null | undefined) => new Intl.NumberFormat("ko-KR").format(Number(value ?? 0));
const yesNoOptions = [
  { label: "전체", value: "All" },
  { label: "자사", value: "Y" },
  { label: "타사", value: "N" },
] as const;

const textSearchFields = [
  { field: "jobName", label: "용역명" },
  { field: "orderClient", label: "발주처" },
  { field: "summary", label: "개요" },
  { field: "remark", label: "비고" },
] as const;
const emptyTextSearch = { jobName: "", orderClient: "", summary: "", remark: "" };

const emptyPage = (page: number, size: number): CompanyPerformancePageResponse => ({
  content: EMPTY_ROWS,
  page,
  size,
  totalElements: 0,
  totalPages: 0,
});

const toRequest = (draft: CompanyPerformanceRecord): CompanyPerformanceUpsertRequest => ({
  jobSeq: draft.jobSeq,
  jobName: text(draft.jobName).trim(),
  jobOwnYn: draft.jobOwnYn,
  generalManagementYn: draft.generalManagementYn,
  contractFromDate: draft.contractFromDate,
  contractToDate: draft.contractToDate,
  jobFinishYn: draft.jobFinishYn,
  stopDate: draft.stopDate,
  summary: text(draft.summary).trim(),
  jobType: text(draft.jobType).trim(),
  jobRatio: text(draft.jobRatio).trim(),
  contractAmt: draft.contractAmt,
  ownAmt: draft.ownAmt,
  orderClient: text(draft.orderClient).trim(),
  remark: text(draft.remark).trim(),
  divisionRate: normalizeDivisionRate(draft.divisionRate),
  clientKind: text(draft.clientKind).trim(),
  businessType: text(draft.businessType).trim(),
  overseeYn: draft.overseeYn,
  createdId: null,
  lastChangedId: null,
});

const toLabelMap = (options: CompanyPerformanceCodeOption[]) =>
  Object.fromEntries(options.map((option) => [option.value, option.label]));

const normalizeDivisionRate = (value: number | null | undefined) => {
  if (value === null || value === undefined) {
    return null;
  }

  return Math.min(Math.max(0, Math.trunc(value)), 100);
};

const codeLabel = (labelByValue: Record<string, string>, value: string | null | undefined) => {
  const normalized = text(value).trim();
  if (!normalized) {
    return "-";
  }
  return labelByValue[normalized] ?? normalized;
};

export function CompanyPerformanceManagementPage() {
  const { canCreate, canDelete, canRead, canUpdate } = useCurrentMenuPermission();
  const tabQueryEnabled = useTabQueryEnabled(canRead);

  const [textSearch, setTextSearch] = useState(emptyTextSearch);
  const [appliedTextSearch, setAppliedTextSearch] = useState(emptyTextSearch);
  const [businessType, setBusinessType] = useState("");
  const [clientKind, setClientKind] = useState("");
  const [jobOwnFilter, setJobOwnFilter] = useState<"All" | "Y" | "N">("Y");
  const [jobFinishFilter, setJobFinishFilter] = useState("All");
  const [contractFromDate, setContractFromDate] = useState("");
  const [contractToDate, setContractToDate] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(COMPANY_PERFORMANCE_PAGE_SIZE);
  const [detailOpen, setDetailOpen] = useState(false);
  const [draft, setDraft] = useState<CompanyPerformanceRecord>(() => emptyDraft());
  const [textInputVersion, setTextInputVersion] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState<CompanyPerformanceRecord | null>(null);
  const { showError, showSuccess, showWarning } = useAppSnackbar();

  const businessTypeReferences = useCommonCodeLevel2Options("CA");
  const jobFinishReferences = useCommonCodeLevel2Options("VA");
  const clientKindReferences = useCommonCodeLevel3Options("PQ", "EA");

  const businessTypeOptions = useMemo<CompanyPerformanceCodeOption[]>(
    () => businessTypeReferences.options.map((option) => ({ label: option.label, value: option.value })),
    [businessTypeReferences.options],
  );
  const jobFinishOptions = useMemo<CompanyPerformanceCodeOption[]>(
    () => jobFinishReferences.options.map((option) => ({ label: option.label, value: option.value })),
    [jobFinishReferences.options],
  );
  const clientKindOptions = useMemo<CompanyPerformanceCodeOption[]>(
    () => clientKindReferences.options.map((option) => ({ label: option.label, value: option.value })),
    [clientKindReferences.options],
  );
  const businessTypeLabelByValue = useMemo(() => toLabelMap(businessTypeOptions), [businessTypeOptions]);
  const jobFinishLabelByValue = useMemo(() => toLabelMap(jobFinishOptions), [jobFinishOptions]);
  const jobFinishFilterOptions = useMemo<CompanyPerformanceCodeOption[]>(
    () => [{ label: "전체", value: "All" }, ...jobFinishOptions],
    [jobFinishOptions],
  );

  const searchParams = useMemo<CompanyPerformanceSearchParams>(
    () => ({
      ...appliedTextSearch,
      businessType,
      clientKind,
      jobOwnYn: jobOwnFilter,
      jobFinishYn: jobFinishFilter,
      contractFromDate,
      contractToDate,
      page,
      size: pageSize,
    }),
    [appliedTextSearch, businessType, clientKind, contractFromDate, contractToDate, jobFinishFilter, jobOwnFilter, page, pageSize],
  );

  const { companyPerformancesQuery } = useCompanyPerformanceQueries({
    enabled: tabQueryEnabled,
    searchParams,
  });

  const companyPerformancesPage = companyPerformancesQuery.data ?? emptyPage(page, pageSize);
  const rows = companyPerformancesPage.content;

  const columns = useMemo<GridColDef<CompanyPerformanceRecord>[]>(
    () => [
      {
        field: "jobFinishYn",
        headerName: "진행상태",
        width: 70,
        align: "center",
        headerAlign: "center",
        renderCell: (params) => {
          const value = text(params.row.jobFinishYn).trim();
          if (value === "Y") {
            return (
              <Chip
                label="진행"
                size="small"
                sx={{
                  backgroundColor: (theme) => theme.palette.info.light,
                  color: (theme) => theme.palette.info.contrastText,
                  fontWeight: 700,
                }}
                variant="filled"
              />
            );
          }
          if (value === "N") {
            return <Chip color="warning" label="중지" size="small" variant="filled" />;
          }
          if (value === "E") {
            return <Chip color="success" label="준공" size="small" variant="filled" />;
          }
          return <Chip color="default" label={(jobFinishLabelByValue[value] ?? value) || "-"} size="small" variant="outlined" />;
        },
      },
      {
        field: "jobOwnYn",
        headerName: "자/타사",
        width: 70,
        align: "center",
        headerAlign: "center",
        renderCell: (params) => (
          <Chip
            color={params.row.jobOwnYn ? "success" : "default"}
            label={params.row.jobOwnYn ? "자사" : "타사"}
            size="small"
            variant={params.row.jobOwnYn ? "filled" : "outlined"}
          />
        ),
      },
      {
        field: "jobName",
        headerName: "용역명",
        minWidth: 480,
        flex: 1.4,
        renderCell: (params) => {
          const summary = text(params.row.summary).trim();
          const missingConstructionKinds = params.row.hasConstructionKinds === false;
          return (
            <Tooltip
              arrow
              enterDelay={400}
              placement="top-start"
              title={
                summary || missingConstructionKinds ? (
                  <Box sx={{ fontSize: 13, lineHeight: 1.6, maxWidth: 560, whiteSpace: "pre-line" }}>
                    {missingConstructionKinds && <Box sx={{ fontWeight: 700 }}>공사종류 미등록</Box>}
                    {summary}
                  </Box>
                ) : (
                  ""
                )
              }
            >
              <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", width: "100%" }}>
                {display(params.row.jobName)}
              </Box>
            </Tooltip>
          );
        },
      },
      { field: "orderClient", headerName: "발주처", minWidth: 160, flex: 1, valueGetter: (_value, row) => display(row.orderClient) },
      { field: "businessType", headerName: "사업유형", align: "center", headerAlign: "center", width: 100, valueGetter: (_value, row) => codeLabel(businessTypeLabelByValue, row.businessType) },
      { field: "contractFromDate", headerName: "계약시작일", align: "center", headerAlign: "center", width: 110, valueGetter: (_value, row) => formatDateDisplay(row.contractFromDate) },
      { field: "contractToDate", headerName: "계약종료일", align: "center", headerAlign: "center", width: 110, valueGetter: (_value, row) => formatDateDisplay(row.contractToDate) },
      { field: "divisionRate", headerName: "지분율(%)", width: 80, align: "right", headerAlign: "right", valueGetter: (_value, row) => (row.divisionRate === null || row.divisionRate === undefined ? "-" : String(row.divisionRate)) },
      { field: "contractAmt", headerName: "계약금액", width: 140, align: "right", headerAlign: "right", valueFormatter: (value) => formatMoney(typeof value === "number" ? value : Number(value ?? 0)) },
      { field: "ownAmt", headerName: "자사금액", width: 140, align: "right", headerAlign: "right", valueFormatter: (value) => formatMoney(typeof value === "number" ? value : Number(value ?? 0)) },
    ],
    [businessTypeLabelByValue, jobFinishLabelByValue],
  );

  const paginationModel = useMemo<GridPaginationModel>(() => ({ page, pageSize }), [page, pageSize]);

  const handleDetailLoaded = useCallback((detail: CompanyPerformanceRecord) => {
    setDraft(detail);
    setTextInputVersion((version) => version + 1);
    setDetailOpen(true);
  }, []);
  const handleMutationError = useCallback((error: unknown, fallbackMessage: string) => {
    showError(error instanceof Error ? error.message : fallbackMessage);
  }, [showError]);

  const { deleteMutation, isDetailLoading, loadDetail, saveMutation } = useCompanyPerformanceMutations({
    canCreate,
    canDelete,
    canUpdate,
    draftSeq: draft.seq,
    onDeleted: () => {
      setDeleteTarget(null);
      setDetailOpen(false);
      setDraft(emptyDraft());
      showSuccess("회사 실적 정보를 삭제했습니다.");
    },
    onDetailLoaded: handleDetailLoaded,
    onError: handleMutationError,
    onSaved: (saved) => {
      setDraft(saved);
      setTextInputVersion((version) => version + 1);
      setDetailOpen(true);
      showSuccess("회사 실적 정보를 저장했습니다.");
    },
    onWarning: showWarning,
  });

  const handleSearch = () => {
    const nextTextSearch = {
      jobName: textSearch.jobName.trim(),
      orderClient: textSearch.orderClient.trim(),
      summary: textSearch.summary.trim(),
      remark: textSearch.remark.trim(),
    };
    const shouldRefetch = page === 0 &&
      textSearchFields.every(({ field }) => appliedTextSearch[field] === nextTextSearch[field]);

    setAppliedTextSearch(nextTextSearch);
    setPage(0);

    if (shouldRefetch) {
      void companyPerformancesQuery.refetch();
    }
  };

  const handleReset = () => {
    const shouldRefetch =
      textSearchFields.every(({ field }) => appliedTextSearch[field] === "") &&
      businessType === "" &&
      clientKind === "" &&
      jobOwnFilter === "Y" &&
      jobFinishFilter === "All" &&
      contractFromDate === "" &&
      contractToDate === "" &&
      page === 0 &&
      pageSize === COMPANY_PERFORMANCE_PAGE_SIZE;

    setTextSearch(emptyTextSearch);
    setAppliedTextSearch(emptyTextSearch);
    setBusinessType("");
    setClientKind("");
    setJobOwnFilter("Y");
    setJobFinishFilter("All");
    setContractFromDate("");
    setContractToDate("");
    setPage(0);
    setPageSize(COMPANY_PERFORMANCE_PAGE_SIZE);

    if (shouldRefetch) {
      void companyPerformancesQuery.refetch();
    }
  };

  const handleNew = () => {
    if (!canCreate) {
      showError("등록 권한이 없습니다.");
      return;
    }
    setDraft(emptyDraft());
    setDetailOpen(true);
  };

  const handleSave = (editedRecord: CompanyPerformanceRecord) => {
    if (editedRecord.seq && !canUpdate) {
      showError("수정 권한이 없습니다.");
      return;
    }
    if (!editedRecord.seq && !canCreate) {
      showError("등록 권한이 없습니다.");
      return;
    }
    if (!text(editedRecord.jobName).trim()) {
      showError("용역명은 필수입니다.");
      return;
    }
    saveMutation.mutate(toRequest(editedRecord));
  };

  return (
    <Box>
      <PageHeader title="회사 실적 관리" action={<NotificationPreferenceButton menuPath={COMPANY_PERFORMANCE_PATH} />} />
      <Suspense fallback={null}>
        <CompanyPerformanceDetailLink enabled={tabQueryEnabled} onOpen={loadDetail} />
      </Suspense>

      <SearchPanel
        onReset={handleReset}
        onSearch={handleSearch}
        searchDisabled={!canRead}
        actions={
          <Button disabled={!canCreate} onClick={handleNew} startIcon={<AddOutlinedIcon />} variant="outlined">
            신규
          </Button>
        }
      >
        {textSearchFields.map(({ field, label }) => (
          <TextField
            key={field}
            label={label}
            onChange={(event) => setTextSearch({ ...textSearch, [field]: event.target.value })}
            size="small"
            sx={standardFieldSx}
            value={textSearch[field]}
          />
        ))}
        <AutoCompleteField mode="select" label="사업 유형" onChange={setBusinessType} options={businessTypeOptions} placeholder="전체" placeholderDisabled={false} showCode sx={{ ...standardFieldSx, minWidth: 160 }} value={businessType} />
        <AutoCompleteField mode="select" label="발주처 구분" onChange={setClientKind} options={clientKindOptions} placeholder="전체" placeholderDisabled={false} showCode sx={{ ...standardFieldSx, minWidth: 180 }} value={clientKind} />
        <TextField label="자사 여부" onChange={(event) => setJobOwnFilter(event.target.value as "All" | "Y" | "N")} select size="small" sx={{ ...standardFieldSx, minWidth: 120 }} value={jobOwnFilter}>
          {yesNoOptions.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField label="준공 상태" onChange={(event) => setJobFinishFilter(event.target.value)} select size="small" sx={{ ...standardFieldSx, minWidth: 120 }} value={jobFinishFilter}>
          {jobFinishFilterOptions.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>
        <DateRangeField
          endValue={contractToDate}
          label="계약 기간"
          onEndChange={setContractToDate}
          onStartChange={setContractFromDate}
          startValue={contractFromDate}
          sx={{ minWidth: 340 }}
        />
      </SearchPanel>

      <Box
        sx={{
          bgcolor: "background.paper",
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 1,
          minWidth: 0,
          p: 2,
        }}
      >
        <Box sx={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: 2, justifyContent: "space-between" }}>
          <Typography sx={{ fontWeight: 800 }} variant="h6">
            회사 실적 목록
          </Typography>
          <Box sx={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: 1.5, justifyContent: "flex-end", ml: "auto" }}>
            <Box role="group" aria-label="회사실적 행 색상 안내" sx={{ alignItems: "center", display: "flex", gap: 0.5, whiteSpace: "nowrap" }}>
              <Box component="span" aria-hidden="true" sx={{ backgroundColor: MISSING_CONSTRUCTION_KINDS_COLOR, borderRadius: 0.5, flexShrink: 0, height: 16, width: 24 }} />
              <Typography color="text.secondary" variant="caption">공사종류 미등록</Typography>
            </Box>
            <Chip label={`총 ${companyPerformancesPage.totalElements}건`} size="small" variant="outlined" />
          </Box>
        </Box>
        <Divider sx={{ my: 1.5 }} />
        <EnterpriseDataGrid<CompanyPerformanceRecord>
          columns={columns}
          getRowClassName={({ row }) => row.hasConstructionKinds === false ? "missing-construction-kinds" : ""}
          getRowId={(row) => row.seq}
          hideFooterSelectedRowCount
          loading={companyPerformancesQuery.isLoading || companyPerformancesQuery.isFetching}
          onPaginationModelChange={(model) => {
            setPage(model.page);
            setPageSize(model.pageSize);
          }}
          onRowDoubleClick={(params) => {
            setDraft(params.row);
            loadDetail(params.row.seq);
          }}
          onRowClick={(params) => setDraft(params.row)}
          pageSizeOptions={[25, 50, COMPANY_PERFORMANCE_PAGE_SIZE, 200]}
          paginationMode="server"
          paginationModel={paginationModel}
          rowCount={companyPerformancesPage.totalElements}
          rowHeight={30}
          rows={rows}
          showPageNumbers
          showToolbar={false}
          wrapperMinHeight="clamp(520px, calc(100vh - 360px), 760px)"
          sx={{
            border: 0,
            height: "100%",
            "& .MuiDataGrid-row:hover": { cursor: "pointer" },
            "& .MuiDataGrid-row.missing-construction-kinds": { backgroundColor: MISSING_CONSTRUCTION_KINDS_COLOR },
            "& .MuiDataGrid-row.missing-construction-kinds:hover": { backgroundColor: "#ffe8a1" },
          }}
        />
      </Box>

      {detailOpen ? <CompanyPerformanceDetailDialog
        businessTypeOptions={businessTypeOptions}
        clientKindOptions={clientKindOptions}
        jobFinishOptions={jobFinishOptions}
        deleteDisabled={!draft.seq || !canDelete || deleteMutation.isPending}
        onClose={() => setDetailOpen(false)}
        onDelete={(editedRecord) => {
          if (!canDelete) {
            showError("삭제 권한이 없습니다.");
            return;
          }
          setDeleteTarget(editedRecord);
        }}
        onFieldChange={(field, value) => setDraft((current) => ({ ...current, [field]: value }))}
        onSave={handleSave}
        open={detailOpen}
        record={draft}
        saveDisabled={saveMutation.isPending || isDetailLoading || (draft.seq ? !canUpdate : !canCreate)}
        textInputVersion={textInputVersion}
      /> : null}

      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        loading={deleteMutation.isPending}
        message={deleteTarget ? `${deleteTarget.jobName} 실적을 삭제하시겠습니까?` : ""}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => { if (deleteTarget?.seq) deleteMutation.mutate(deleteTarget.seq); }}
      />
    </Box>
  );
}
