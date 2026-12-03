"use client";

import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  MenuItem,
  TextField,
  Typography,
} from "@mui/material";
import type { GridColDef, GridPaginationModel } from "@mui/x-data-grid";
import { useEffect, useMemo, useRef, useState } from "react";

import { EnterpriseDataGrid } from "@/components/common/EnterpriseDataGrid";
import { ConfirmDeleteDialog } from "@/components/common/ConfirmActionDialog";
import { standardFieldSx } from "@/components/common/FormControls";
import { KakaoPostcodeFields } from "@/components/common/KakaoPostcodeFields";
import { PageHeader } from "@/components/common/PageHeader";
import { SearchPanel } from "@/components/common/SearchPanel";
import { useTabQueryEnabled } from "@/components/layout/TabActivityContext";
import { useCurrentMenuPermission } from "@/lib/permissions/useCurrentMenuPermission";
import { useAppSnackbar } from "@/lib/providers/AppSnackbarProvider";
import { useCommonCodeLevel2Options } from "@/modules/common/reference/useReferenceOptions";
import { useClientCodeManagement } from "@/modules/code/clients/application/useClientCodeManagement";
import {
  CLIENT_CODE_PAGE_SIZE,
  type ClientCodeRecord,
  type ClientCodeSearchParams,
  type ClientCodeUpsertRequest,
} from "@/modules/code/clients/api";

const EMPTY_ROWS: ClientCodeRecord[] = [];
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

const emptyDraft = (): ClientCodeRecord => ({
  clientCode: "",
  orderEngName: "",
  businessNo: "",
  corpNo: "",
  orderNameLong: "",
  owner: "",
  businessSectors: "",
  businessItems: "",
  orderClass: "",
  clientCategory: "",
  zipCode: "",
  addr1: "",
  addr2: "",
  remark: "",
  companyType: "",
  homeUrl: "",
  otype: "",
  createdAt: null,
  createdId: null,
  lastChangedAt: null,
  lastChangedId: null,
});

const text = (value: string | null | undefined) => value ?? "";
const display = (value: string | null | undefined) => (value?.trim() ? value : "-");

const toCodeOptions = (options: Array<{ label: string; value: string }>) =>
  options.map((item) => ({
    label: `${item.value} - ${item.label}`,
    name: item.label,
    value: item.value,
  }));

const optionName = (options: Array<{ name: string; value: string }>, value: string | null | undefined) =>
  options.find((item) => item.value === value)?.name ?? display(value);

const toRequest = (draft: ClientCodeRecord): ClientCodeUpsertRequest => ({
  clientCode: draft.clientCode.trim(),
  orderEngName: text(draft.orderEngName).trim(),
  businessNo: text(draft.businessNo).trim(),
  corpNo: text(draft.corpNo).trim(),
  orderNameLong: draft.orderNameLong.trim(),
  owner: text(draft.owner).trim(),
  businessSectors: text(draft.businessSectors).trim(),
  businessItems: text(draft.businessItems).trim(),
  orderClass: text(draft.orderClass).trim(),
  clientCategory: text(draft.clientCategory).trim() || null,
  zipCode: text(draft.zipCode).trim(),
  addr1: text(draft.addr1).trim(),
  addr2: text(draft.addr2).trim(),
  remark: text(draft.remark).trim(),
  companyType: text(draft.companyType).trim(),
  homeUrl: text(draft.homeUrl).trim(),
  otype: text(draft.otype).trim(),
  createdId: null,
  lastChangedId: null,
});

export function ClientCodesManagementPage() {
  const { canCreate, canDelete, canRead, canUpdate } = useCurrentMenuPermission();
  const tabQueryEnabled = useTabQueryEnabled(canRead);
  const initialSelectionApplied = useRef(false);
  const [businessName, setBusinessName] = useState("");
  const [appliedBusinessName, setAppliedBusinessName] = useState("");
  const [orderClassFilter, setOrderClassFilter] = useState("All");
  const [companyTypeFilter, setCompanyTypeFilter] = useState("All");
  const [paginationModel, setPaginationModel] = useState<GridPaginationModel>({ page: 0, pageSize: CLIENT_CODE_PAGE_SIZE });
  const { page, pageSize } = paginationModel;
  const [searchTick, setSearchTick] = useState(0);
  const [selectedClientCode, setSelectedClientCode] = useState("");
  const [draft, setDraft] = useState<ClientCodeRecord>(() => emptyDraft());
  const [deleteTarget, setDeleteTarget] = useState<ClientCodeRecord | null>(null);
  const { showError, showInfo, showSuccess } = useAppSnackbar();

  const orderClassReferences = useCommonCodeLevel2Options("QA", { useYn: "Y" }, { enabled: tabQueryEnabled });
  const companyTypeReferences = useCommonCodeLevel2Options("T7", { useYn: "Y" }, { enabled: tabQueryEnabled });

  const orderClassOptions = useMemo(() => toCodeOptions(orderClassReferences.options), [orderClassReferences.options]);
  const companyTypeOptions = useMemo(() => toCodeOptions(companyTypeReferences.options), [companyTypeReferences.options]);

  const searchParams = useMemo<ClientCodeSearchParams>(
    () => ({
      businessName: appliedBusinessName,
      companyType: companyTypeFilter,
      orderClass: orderClassFilter,
      page,
      size: pageSize,
    }),
    [appliedBusinessName, companyTypeFilter, orderClassFilter, page, pageSize],
  );

  const { deleteMutation, query: clientCodesQuery, saveMutation } = useClientCodeManagement({
    canCreate, canDelete, canRead, canUpdate, enabled: tabQueryEnabled, params: searchParams, revision: searchTick,
    onDeleted: () => { setDeleteTarget(null); setSelectedClientCode(""); setDraft(emptyDraft()); showSuccess("발주처 정보를 삭제했습니다."); },
    onError: (error) => showError(error instanceof Error ? error.message : "발주처 요청에 실패했습니다."),
    onSaved: (saved) => { setSelectedClientCode(saved.clientCode); setDraft(saved); showSuccess("발주처 정보를 저장했습니다."); },
  });
  const clientCodesPage = clientCodesQuery.data;
  const rows = clientCodesQuery.isPlaceholderData ? EMPTY_ROWS : clientCodesPage?.content ?? EMPTY_ROWS;
  const totalClients = clientCodesPage?.totalElements ?? 0;
  const pageStart = (clientCodesPage?.page ?? page) * (clientCodesPage?.size ?? pageSize) + 1;
  const totalLabel = `총 ${totalClients.toLocaleString("ko-KR")}건`;
  const listRangeLabel = rows.length > 0
    ? `${pageStart.toLocaleString("ko-KR")}–${(pageStart + rows.length - 1).toLocaleString("ko-KR")} / ${totalLabel}`
    : totalLabel;

  const columns = useMemo<GridColDef<ClientCodeRecord>[]>(
    () => [
      { field: "clientCode", headerName: "코드", width: 90 },
      {
        field: "orderNameLong",
        headerName: "발주처명",
        minWidth: 220,
        flex: 1.2,
        valueGetter: (_value, row) => display(row.orderNameLong),
      },
      { field: "businessNo", headerName: "사업자번호", width: 130, valueGetter: (_value, row) => display(row.businessNo) },
      {
        field: "orderClass",
        headerName: "발주처 분류",
        width: 140,
        valueGetter: (_value, row) => optionName(orderClassOptions, row.orderClass),
      },
      {
        field: "clientCategory",
        headerName: "발주처 구분",
        width: 140,
        valueGetter: (_value, row) => display(row.clientCategory),
      },
      {
        field: "companyType",
        headerName: "상위기관",
        width: 140,
        valueGetter: (_value, row) => optionName(companyTypeOptions, row.companyType),
      },
      { field: "owner", headerName: "대표자", width: 110, valueGetter: (_value, row) => display(row.owner) },
    ],
    [companyTypeOptions, orderClassOptions],
  );

  const selectedRowModel = useMemo(
    () => ({ type: "include" as const, ids: new Set(selectedClientCode ? [selectedClientCode] : []) }),
    [selectedClientCode],
  );

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (clientCodesQuery.isLoading || clientCodesQuery.isFetching) {
      return;
    }

    if (rows.length === 0) {
      setSelectedClientCode("");
      setDraft((current) => (current.clientCode ? emptyDraft() : current));
      return;
    }

    if (!initialSelectionApplied.current) {
      initialSelectionApplied.current = true;
      setSelectedClientCode(rows[0].clientCode);
      setDraft(rows[0]);
      return;
    }

    if (selectedClientCode && !rows.some((row) => row.clientCode === selectedClientCode)) {
      setSelectedClientCode(rows[0].clientCode);
      setDraft(rows[0]);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [clientCodesQuery.isFetching, clientCodesQuery.isLoading, rows, selectedClientCode]);

  const updateDraft = <K extends keyof ClientCodeRecord>(field: K, value: ClientCodeRecord[K]) => {
    setDraft((current) => ({ ...current, [field]: value }));
  };

  const handleSearch = (keyword: string) => {
    setBusinessName(keyword);
    setAppliedBusinessName(keyword);
    setPaginationModel((current) => ({ ...current, page: 0 }));
    setSearchTick((current) => current + 1);
  };

  const handleReset = () => {
    setBusinessName("");
    setAppliedBusinessName("");
    setOrderClassFilter("All");
    setCompanyTypeFilter("All");
    setPaginationModel((current) => ({ ...current, page: 0 }));
    setSearchTick((current) => current + 1);
  };

  const handleNew = () => {
    setSelectedClientCode("");
    setDraft(emptyDraft());
    showInfo("신규 발주처 입력 상태로 전환했습니다.");
  };

  const handleSave = () => {
    if (!canUpdate && selectedClientCode) {
      showError("수정 권한이 없습니다.");
      return;
    }
    if (!canCreate && !selectedClientCode) {
      showError("등록 권한이 없습니다.");
      return;
    }
    if (!draft.clientCode.trim() || !draft.orderNameLong.trim()) {
      showError("발주처 코드와 발주처명(정식)은 필수입니다.");
      return;
    }
    saveMutation.mutate({ clientCode: selectedClientCode, request: toRequest(draft) });
  };

  const handleDelete = () => {
    if (!canDelete) {
      showError("삭제 권한이 없습니다.");
      return;
    }
    if (!selectedClientCode || !draft.clientCode) {
      showError("발주처를 먼저 선택하세요.");
      return;
    }
    setDeleteTarget(draft);
  };

  const listGrid = useMemo(
    () => (
      <EnterpriseDataGrid<ClientCodeRecord>
        columns={columns}
        getRowId={(row) => row.clientCode}
        hideFooterSelectedRowCount
        loading={clientCodesQuery.isLoading || clientCodesQuery.isFetching}
        onPaginationModelChange={setPaginationModel}
        onRowClick={(params) => {
          setSelectedClientCode(params.row.clientCode);
          setDraft(params.row);
        }}
        pageSizeOptions={PAGE_SIZE_OPTIONS}
        paginationMode="server"
        paginationModel={paginationModel}
        rowCount={totalClients}
        rowSelectionModel={selectedRowModel}
        rows={rows}
        showToolbar={false}
        wrapperMinHeight="clamp(360px, calc(100dvh - 340px), 640px)"
        sx={{
          border: 0,
          "& .MuiDataGrid-row:hover": { cursor: "pointer" },
        }}
      />
    ),
    [clientCodesQuery.isFetching, clientCodesQuery.isLoading, columns, paginationModel, rows, selectedRowModel, totalClients],
  );

  return (
    <Box>
      <PageHeader title="발주처 관리"/>


      <SearchPanel
        keyword={businessName}
        keywordLabel="발주처명"
        keywordPlaceholder="발주처명, 코드, 사업자번호 검색"
        onKeywordChange={setBusinessName}
        onReset={handleReset}
        onSearch={handleSearch}
        searchDisabled={!canRead}
        resetLabel="초기화"
        searchLabel="조회"
      >
        <TextField
          label="발주처 분류"
          onChange={(event) => {
            setOrderClassFilter(event.target.value);
            setPaginationModel((current) => ({ ...current, page: 0 }));
          }}
          select
          size="small"
          sx={{ ...standardFieldSx, minWidth: 180 }}
          value={orderClassFilter}
        >
          <MenuItem value="All">전체</MenuItem>
          {orderClassOptions.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="상위기관"
          onChange={(event) => {
            setCompanyTypeFilter(event.target.value);
            setPaginationModel((current) => ({ ...current, page: 0 }));
          }}
          select
          size="small"
          sx={{ ...standardFieldSx, minWidth: 180 }}
          value={companyTypeFilter}
        >
          <MenuItem value="All">전체</MenuItem>
          {companyTypeOptions.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>
      </SearchPanel>

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr", xl: "minmax(0, 7fr) minmax(420px, 5fr)" },
        }}
      >
        <Box sx={{ bgcolor: "background.paper", border: "1px solid", borderColor: "divider", borderRadius: 1, minWidth: 0, p: 2 }}>
          <Box sx={{ alignItems: "center", display: "flex", gap: 2, justifyContent: "space-between" }}>
            <Typography sx={{ fontWeight: 800 }} variant="h6">
              발주처 목록
            </Typography>
            <Chip label={listRangeLabel} size="small" variant="outlined" />
          </Box>
          <Divider sx={{ my: 1.5 }} />
          {clientCodesQuery.isError && (
            <Alert severity="error" sx={{ mb: 1 }}>
              {clientCodesQuery.error.message}
            </Alert>
          )}
          {listGrid}
        </Box>

        <Box sx={{ bgcolor: "background.paper", border: "1px solid", borderColor: "divider", borderRadius: 1, minWidth: 0, p: 2 }}>
          <Box sx={{ alignItems: "flex-start", display: "flex", gap: 2, justifyContent: "space-between" }}>
            <Box>
              <Typography sx={{ fontWeight: 800 }} variant="h6">
                발주처 상세
              </Typography>
            </Box>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, justifyContent: "flex-end" }}>
              <Button disabled={!canCreate} onClick={handleNew} startIcon={<AddOutlinedIcon />} variant="outlined">
                신규
              </Button>
              <Button
                disabled={saveMutation.isPending || (selectedClientCode ? !canUpdate : !canCreate)}
                onClick={handleSave}
                startIcon={<SaveOutlinedIcon />}
                variant="contained"
              >
                저장
              </Button>
              <Button
                color="error"
                disabled={!selectedClientCode || !canDelete || deleteMutation.isPending}
                onClick={handleDelete}
                startIcon={<DeleteOutlineOutlinedIcon />}
                variant="outlined"
              >
                삭제
              </Button>
            </Box>
          </Box>

          <Divider sx={{ my: 1.5 }} />

          <Box sx={{ display: "grid", gap: 1.5 }}>
            <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
              <TextField
                fullWidth
                label="발주처 코드"
                disabled={Boolean(selectedClientCode)}
                onChange={(event) => updateDraft("clientCode", event.target.value)}
                required
                size="small"
                sx={standardFieldSx}
                value={draft.clientCode}
              />
              <TextField
                fullWidth
                label="발주처 분류"
                onChange={(event) => updateDraft("orderClass", event.target.value)}
                select
                size="small"
                sx={standardFieldSx}
                value={text(draft.orderClass)}
              >
                <MenuItem value="">선택</MenuItem>
                {orderClassOptions.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </TextField>
            </Box>

            <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "minmax(0, 2fr) minmax(0, 1fr)" } }}>
              <TextField
                fullWidth
                label="발주처명"
                onChange={(event) => updateDraft("orderNameLong", event.target.value)}
                required
                size="small"
                sx={standardFieldSx}
                value={draft.orderNameLong}
              />
              <TextField
                fullWidth
                label="발주처 구분"
                onChange={(event) => updateDraft("clientCategory", event.target.value)}
                size="small"
                slotProps={{ htmlInput: { maxLength: 100 } }}
                sx={standardFieldSx}
                value={text(draft.clientCategory)}
              />
              <TextField
                fullWidth
                label="발주처 영문명"
                onChange={(event) => updateDraft("orderEngName", event.target.value)}
                size="small"
                sx={standardFieldSx}
                value={text(draft.orderEngName)}
              />
            </Box>

            <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
              <TextField
                fullWidth
                label="사업자번호"
                onChange={(event) => updateDraft("businessNo", event.target.value)}
                size="small"
                sx={standardFieldSx}
                value={text(draft.businessNo)}
              />
              <TextField
                fullWidth
                label="법인번호"
                onChange={(event) => updateDraft("corpNo", event.target.value)}
                size="small"
                sx={standardFieldSx}
                value={text(draft.corpNo)}
              />
            </Box>

            <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
              <TextField
                fullWidth
                label="대표자"
                onChange={(event) => updateDraft("owner", event.target.value)}
                size="small"
                sx={standardFieldSx}
                value={text(draft.owner)}
              />
              <TextField
                fullWidth
                label="상위기관"
                onChange={(event) => updateDraft("companyType", event.target.value)}
                select
                size="small"
                sx={standardFieldSx}
                value={text(draft.companyType)}
              >
                <MenuItem value="">선택</MenuItem>
                {companyTypeOptions.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </TextField>
            </Box>

            <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
              <TextField
                fullWidth
                label="업종"
                onChange={(event) => updateDraft("businessSectors", event.target.value)}
                size="small"
                sx={standardFieldSx}
                value={text(draft.businessSectors)}
              />
              <TextField
                fullWidth
                label="업태"
                onChange={(event) => updateDraft("businessItems", event.target.value)}
                size="small"
                sx={standardFieldSx}
                value={text(draft.businessItems)}
              />
            </Box>

            <KakaoPostcodeFields
              address={text(draft.addr1)}
              addressDetail={text(draft.addr2)}
              onChange={({ address, addressDetail, postalCode }) => {
                updateDraft("zipCode", postalCode);
                updateDraft("addr1", address);
                updateDraft("addr2", addressDetail);
              }}
              postalCode={text(draft.zipCode)}
            />

            <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
              <TextField
                fullWidth
                label="홈페이지 URL"
                onChange={(event) => updateDraft("homeUrl", event.target.value)}
                size="small"
                sx={standardFieldSx}
                value={text(draft.homeUrl)}
              />
              <TextField
                fullWidth
                label="OTYPE"
                onChange={(event) => updateDraft("otype", event.target.value)}
                size="small"
                sx={standardFieldSx}
                value={text(draft.otype)}
              />
            </Box>

            <TextField
              fullWidth
              label="비고"
              minRows={3}
              multiline
              onChange={(event) => updateDraft("remark", event.target.value)}
              size="small"
              sx={standardFieldSx}
              value={text(draft.remark)}
            />
          </Box>
        </Box>
      </Box>

      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        loading={deleteMutation.isPending}
        message="발주처를 삭제하시겠습니까?"
        targetLabel={deleteTarget ? `${deleteTarget.clientCode} - ${deleteTarget.orderNameLong}` : undefined}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => { if (deleteTarget) deleteMutation.mutate(deleteTarget.clientCode); }}
      />
    </Box>
  );
}
