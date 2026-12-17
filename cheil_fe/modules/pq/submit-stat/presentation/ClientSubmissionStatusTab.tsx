import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import { Alert, Box, Button, Link, Paper, Stack, ToggleButton, ToggleButtonGroup } from "@mui/material";
import { gridNumberComparator, gridStringOrNumberComparator, type GridColDef, type GridRenderCellParams } from "@mui/x-data-grid";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";

import { CheckboxSelectInput } from "@/components/common/CheckboxSelectInput";
import { DateInput } from "@/components/common/DateTimeInput";
import { EnterpriseDataGrid } from "@/components/common/EnterpriseDataGrid";
import { useAppSnackbar } from "@/lib/providers/AppSnackbarProvider";
import { useSubmissionStatClientOptions } from "@/modules/code/submit-stat-clients/application/useSubmissionStatClients";
import { useCommonCodeLevel2Options, useUserOptions } from "@/modules/common/reference/useReferenceOptions";
import { bidNoticeRegistrantNames } from "@/modules/pq/bid-notice/application/mapper";
import { buildBidNoticeGridColumns } from "@/modules/pq/bid-notice/presentation/bidNoticeGridColumns";
import { toSubmissionDetailRow } from "../application/mapper";
import { loadClientSubmissionRowsForExport, useClientSubmissionStatus, useSubmissionDepartmentOptions } from "../application/useBidNoticeSubmissionStatus";
import type { ClientSubmissionFilters } from "../domain/submissionStatus";
import { departmentOrder, submissionStatusHeight, wholeNumber, type SubmissionDetailSelection } from "./submissionStatusRows";

const BidNoticeSubmissionDetailDialog = dynamic(
  () => import("./BidNoticeSubmissionDetailDialog").then((module) => module.BidNoticeSubmissionDetailDialog),
  { ssr: false },
);

type SubmissionMetric = "count" | "amount";
type SubmissionTotals = Record<SubmissionMetric, number>;

const amountFormat = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 8 });
const wonPerMillion = 1_000_000;
const emptyTotals: SubmissionTotals = { count: 0, amount: 0 };
const clientOrderMethodCodes = new Set(["FAD", "FAI", "FAL", "FAA", "FAN", "FAK", "FAM", "FAO", "FAP", "FAJ"]);

type ClientSubmissionRow = {
  id: string;
  clientCode: string | null;
  clientName: string;
  departments: Record<string, SubmissionTotals>;
  total: SubmissionTotals;
};

const departmentField = (code: string | null) => `department:${code ?? ""}`;
const departmentTotalRowId = "department-totals";

export function ClientSubmissionStatusTab({ enabled, visible }: { enabled: boolean; visible: boolean }) {
  const [filters, setFilters] = useState<ClientSubmissionFilters>(() => ({
    year: Number(new Intl.DateTimeFormat("en-US", { year: "numeric", timeZone: "Asia/Seoul" }).format(new Date())),
    departmentCodes: [],
    clientCodes: [],
    orderMethods: [],
  }));
  const [yearInput, setYearInput] = useState(String(filters.year));
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
  const [selectedClientCodes, setSelectedClientCodes] = useState<string[]>([]);
  const [selectedMethods, setSelectedMethods] = useState<string[]>([]);
  const [revision, setRevision] = useState(0);
  const [metric, setMetric] = useState<SubmissionMetric>("count");
  const [detailSelection, setDetailSelection] = useState<SubmissionDetailSelection | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const { showError, showInfo } = useAppSnackbar();
  const { options: departments, labelByValue, isPending: isDepartmentPending, error: departmentError } =
    useSubmissionDepartmentOptions(enabled);
  const { data: statClients, error: statClientError } = useSubmissionStatClientOptions(enabled);
  const clientOptions = useMemo(() => (statClients ?? [])
    .filter((client) => client.enabled)
    .map(({ code, clientName }) => ({ value: code, label: clientName })), [statClients]);
  const orderMethodReference = useCommonCodeLevel2Options("FA", {}, { enabled }, "level2Code");
  const businessTypeReference = useCommonCodeLevel2Options("CA", {}, { enabled });
  const participationReference = useCommonCodeLevel2Options("YA", {}, { enabled });
  const registrants = useUserOptions({ useYn: "Y" }, { enabled });
  const orderMethodOptions = orderMethodReference.options;
  const orderMethods = useMemo(
    () => orderMethodOptions.filter(({ value, item }) => item.useYn && clientOrderMethodCodes.has(value)),
    [orderMethodOptions],
  );
  const { data, error, isFetching } = useClientSubmissionStatus(filters, revision, enabled);

  const { rows, columns } = useMemo(() => {
    const clients = new Map<string, ClientSubmissionRow>();
    const departmentCodes = new Set<string | null>(filters.departmentCodes);
    for (const item of data ?? []) {
      if (!item.total) departmentCodes.add(item.departmentCode);
      const id = item.allClients ? departmentTotalRowId : JSON.stringify(item.clientCode);
      const row = clients.get(id) ?? {
        id, clientCode: item.clientCode,
        clientName: item.allClients ? "부서별 합계" : item.clientName || item.clientCode || "미지정",
        departments: {}, total: emptyTotals,
      };
      const totals = { count: item.count, amount: item.amount / wonPerMillion };
      if (item.total) row.total = totals;
      else row.departments[departmentField(item.departmentCode)] = totals;
      clients.set(id, row);
    }

    if (clients.size > 0 && departmentCodes.size === 0) {
      for (const { value } of departments) departmentCodes.add(value);
    }
    const departmentColumns = Array.from(departmentCodes, (code) => ({
      code, label: code === null ? "미지정" : labelByValue[code] || code,
    })).sort((left, right) => Number(left.code === null) - Number(right.code === null)
      || departmentOrder.compare(left.label, right.label));
    const clientGroupName = filters.clientCodes.length > 0 ? "선택한 발주처" : "전체 발주처";
    const renderDetailCell = (
      { row, value, hasFocus, colDef }: GridRenderCellParams<ClientSubmissionRow, number>,
      code: string | null,
      allDepartments: boolean,
    ) => {
      if (value == null || value === 0) return "-";
      const displayValue = (metric === "amount" ? amountFormat : wholeNumber).format(value);
      if (value < 0) return displayValue;

      const label = allDepartments ? "부서 합계" : colDef.headerName ?? colDef.field;
      const allClients = row.id === departmentTotalRowId;
      return (
        <Link
          component="button"
          type="button"
          underline="none"
          tabIndex={hasFocus ? 0 : -1}
          aria-label={`${row.clientName} ${label} ${displayValue} 상세 보기`}
          aria-haspopup="dialog"
          sx={{ font: "inherit", cursor: "pointer", fontVariantNumeric: "tabular-nums" }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") event.stopPropagation();
          }}
          onClick={(event) => {
            event.stopPropagation();
            setDetailSelection({
              filters: {
                firstYear: filters.year, lastYear: filters.year, fromMonth: 1, throughMonth: 12,
                departmentCode: code, allDepartments,
                ...(allClients ? { allClients } : { clientCode: row.clientCode }),
                clientCodes: filters.clientCodes, departmentCodes: filters.departmentCodes, orderMethods: filters.orderMethods,
              },
              clientName: allClients ? clientGroupName : row.clientName,
              departmentName: label,
              columnLabel: colDef.headerName ?? colDef.field,
              displayValue,
            });
          }}
        >
          {displayValue}
        </Link>
      );
    };
    const numericWidth = metric === "amount" ? 145 : 120;
    const columns: GridColDef<ClientSubmissionRow>[] = [
      { field: "clientName", headerName: "발주처", minWidth: 200, flex: 1, sortComparator: departmentOrder.compare },
      ...departmentColumns.map<GridColDef<ClientSubmissionRow>>(({ code, label }) => {
        const field = departmentField(code);
        return {
          field, headerName: label, type: "number", width: numericWidth,
          valueGetter: (_value, row) => row.departments[field]?.[metric] ?? 0,
          renderCell: (params) => renderDetailCell(params, code, false),
        };
      }),
      {
        field: "total", headerName: metric === "amount" ? "합계 (백만원)" : "합계 (건)", type: "number", width: numericWidth,
        valueGetter: (_value, row) => row.total[metric],
        renderCell: (params) => renderDetailCell(params, null, true),
      },
    ];
    return {
      rows: [...clients.values()],
      columns: columns.map<GridColDef<ClientSubmissionRow>>((column) => ({
        ...column,
        getSortComparator: (direction) => (left, right, leftCell, rightCell) => {
          if (leftCell.id === departmentTotalRowId || rightCell.id === departmentTotalRowId) {
            return Number(rightCell.id === departmentTotalRowId) - Number(leftCell.id === departmentTotalRowId);
          }
          const compare = column.sortComparator ?? (column.type === "number" ? gridNumberComparator : gridStringOrNumberComparator);
          return (direction === "desc" ? -1 : 1) * compare(left, right, leftCell, rightCell);
        },
      })),
    };
  }, [data, departments, filters, labelByValue, metric]);
  const searchDisabled = !enabled || !yearInput || isFetching;
  const exportDisabled = !enabled || isExporting || isFetching || isDepartmentPending
    || orderMethodReference.isPending || businessTypeReference.isPending || participationReference.isPending || registrants.isPending;
  const exportRows = async () => {
    if (exportDisabled) return;
    setIsExporting(true);
    try {
      const referenceError = departmentError ?? orderMethodReference.error ?? businessTypeReference.error ?? participationReference.error;
      if (referenceError) throw referenceError;
      const notices = await loadClientSubmissionRowsForExport(filters);
      if (!notices.length) {
        showInfo("엑셀로 내려받을 제출 공고가 없습니다.");
        return;
      }
      const rows = notices.map((notice) => toSubmissionDetailRow(
        notice, labelByValue, businessTypeReference.labelByValue, participationReference.labelByValue,
        orderMethodReference.labelByValue,
      ));
      const registrantNames = bidNoticeRegistrantNames(registrants.items);
      const columns = buildBidNoticeGridColumns<ReturnType<typeof toSubmissionDetailRow>>(registrantNames);
      const { downloadSubmissionDetailWorkbook } = await import("./submissionDetailExcel");
      await downloadSubmissionDetailWorkbook(`PQ_발주처별_제출현황_${filters.year}_원본`, [
        ...columns,
        { field: "noticeNumber", headerName: "공고번호", width: 165 },
        { field: "submissionStatClientName", headerName: "제출현황 발주처 분류", width: 200 },
        { field: "orderMethodLabel", headerName: "발주방식", width: 135 },
      ], rows, registrantNames);
    } catch (error) {
      showError(error instanceof Error ? error.message : "엑셀을 다운로드하지 못했습니다.");
    } finally {
      setIsExporting(false);
    }
  };

  if (!visible) return null;

  return (
    <Stack spacing={2}>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Box
          component="form"
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "minmax(0, 1fr)",
              sm: "repeat(2, minmax(0, 150px))",
              md: "130px repeat(3, minmax(0, 150px)) auto",
            },
            gap: 1.5,
            alignItems: "end",
            justifyContent: "start",
          }}
          onSubmit={(event) => {
            event.preventDefault();
            if (searchDisabled) return;
            setFilters({ year: Number(yearInput), departmentCodes: selectedDepartments, clientCodes: selectedClientCodes, orderMethods: selectedMethods });
            setRevision((current) => current + 1);
          }}
        >
          <DateInput label="연도" mode="year" min="1900-01-01" required value={yearInput} onChange={setYearInput} />
          <CheckboxSelectInput label="부서" labelPlacement="inside" name="submission-departments" options={departments} value={selectedDepartments} onChange={(_name, values) => setSelectedDepartments(values)} />
          <CheckboxSelectInput label="발주처" labelPlacement="inside" name="submission-clients" options={clientOptions} value={selectedClientCodes} onChange={(_name, values) => setSelectedClientCodes(values)} />
          <CheckboxSelectInput label="발주방식" labelPlacement="inside" name="submission-order-methods" options={orderMethods} value={selectedMethods} onChange={(_name, values) => setSelectedMethods(values)} />
          <Button disabled={searchDisabled} startIcon={<SearchOutlinedIcon />} type="submit" variant="contained" sx={{ justifySelf: { sm: "start" } }}>조회</Button>
        </Box>
      </Paper>
      {statClientError && <Alert severity="error">{statClientError.message}</Alert>}
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
        <ToggleButtonGroup
          aria-label="제출 현황 표시 값"
          exclusive
          size="small"
          value={metric}
          onChange={(_event, value: SubmissionMetric | null) => { if (value) setMetric(value); }}
        >
          <ToggleButton value="count">건수</ToggleButton>
          <ToggleButton value="amount">금액 (백만원)</ToggleButton>
        </ToggleButtonGroup>
        <Button
          disabled={exportDisabled}
          onClick={exportRows}
          size="small"
          startIcon={<FileDownloadOutlinedIcon />}
          variant="outlined"
        >
          {isExporting ? "다운로드 중…" : "공고문 원본 엑셀"}
        </Button>
      </Stack>
      {error ? <Alert severity="error">{error.message}</Alert> : (
        <EnterpriseDataGrid
          aria-label={metric === "amount" ? "발주처별 부서 제출 금액 (백만원)" : "발주처별 부서 제출 건수"}
          getRowClassName={({ id }) => id === departmentTotalRowId ? "submission-department-total" : ""}
          rows={rows}
          columns={columns}
          loading={isFetching}
          readOnly
          rowSelection={false}
          showPrintButton={false}
          showXlsxExportButton={rows.length > 0}
          exportFileNamePrefix={`PQ_발주처별_제출현황_${filters.year}_${metric === "amount" ? "금액(백만원)" : "건수"}`}
          wrapperMinHeight={submissionStatusHeight}
          pageSizeOptions={[25, 50, 100]}
          initialState={{ pagination: { paginationModel: { page: 0, pageSize: 25 } } }}
          localeText={{ noRowsLabel: "조회된 제출 실적이 없습니다." }}
          sx={{ "& .submission-department-total": { bgcolor: "action.hover", fontWeight: 800 } }}
        />
      )}
      {detailSelection && (
        <BidNoticeSubmissionDetailDialog
          selection={detailSelection}
          departmentLabels={labelByValue}
          enabled={enabled}
          onClose={() => setDetailSelection(null)}
        />
      )}
    </Stack>
  );
}
