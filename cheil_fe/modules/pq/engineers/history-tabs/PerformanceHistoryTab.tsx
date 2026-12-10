"use client";

import { Alert } from "@mui/material";
import type { GridColDef, GridRowParams } from "@mui/x-data-grid";
import { useMemo, useState } from "react";

import { EnterpriseDataGrid } from "@/components/common/EnterpriseDataGrid";
import { formatReferenceLabel } from "@/modules/common/reference/referenceFormat";
import { useCommonCodeLevel3Options } from "@/modules/common/reference/useReferenceOptions";
import { CompanyPerformanceDetailPopup } from "@/modules/pq/company-performance/CompanyPerformanceDetailDialog";
import { calculateHistoryParticipationRatios, groupParticipationRows } from "@/modules/pq/company-performance/domain/participationRatio";
import { participationRatioCellClassName, participationRatioHighlightSx } from "@/modules/pq/company-performance/presentation/participationRatioHighlight";
import type { CareerDetailRecord } from "@/modules/pq/engineers/EngineerPersonalInfoTypes";
import { historyGridSx } from "@/modules/pq/engineers/history-tabs/historyTabCommon";

type PerformanceHistoryTabProps = {
  canRead: boolean;
  engineerId: string;
  performanceRefs: CareerDetailRecord[];
};

const participationGroupKey = (row: CareerDetailRecord) => row.seq ? `project:${row.seq}` : `row:${row.id}`;
const projectCellSpanKey = (_value: unknown, row: CareerDetailRecord) =>
  row.seq ? JSON.stringify([row.seq, row.jobName]) : `row:${row.id}`;

function formatDate(value: unknown) {
  const normalized = String(value ?? "").replace(/\D/g, "").slice(0, 8);
  if (normalized.length !== 8) {
    return String(value ?? "");
  }
  return `${normalized.slice(0, 4)}-${normalized.slice(4, 6)}-${normalized.slice(6, 8)}`;
}

export function PerformanceHistoryTab({ canRead, engineerId, performanceRefs }: PerformanceHistoryTabProps) {
  const [detailSeq, setDetailSeq] = useState<number | null>(null);
  const groups = useMemo(() => groupParticipationRows(performanceRefs, participationGroupKey), [performanceRefs]);
  const rows = useMemo(() => Array.from(groups.values()).flat(), [groups]);
  const participationRatios = useMemo(() => calculateHistoryParticipationRatios(groups), [groups]);

  const jobClassOptionsQuery = useCommonCodeLevel3Options("PQ", "DA", { useYn: "Y" }, { enabled: canRead });

  const jobClassLabelByCode = jobClassOptionsQuery.labelByValue;

  const columns = useMemo<GridColDef<CareerDetailRecord>[]>(
    () => {
      const leftAlignedFields = new Set(["jobName", "orderClient", "compName", "method", "remark"]);
      const columns: GridColDef<CareerDetailRecord>[] = [
      { field: "seq", headerName: "회사실적 ID", minWidth: 90, flex: 1, align: "center", headerAlign: "center", rowSpanValueGetter: projectCellSpanKey },
      { field: "jobName", headerName: "용역명", minWidth: 240, flex: 1.2, headerAlign: "center", rowSpanValueGetter: projectCellSpanKey },
      { field: "orderClient", headerName: "발주처명", minWidth: 160, flex: 1, headerAlign: "center", rowSpanValueGetter: projectCellSpanKey },
      {
        field: "startDate",
        headerName: "참여시작",
        width: 110,
        valueFormatter: (value) => formatDate(value),
      },
      {
        field: "endDate",
        headerName: "참여종료",
        width: 110,
        valueFormatter: (value) => formatDate(value),
      },
      {
        field: "participationRatio",
        headerName: "참여도",
        type: "number",
        width: 95,
        rowSpanValueGetter: (_value, row) => participationGroupKey(row),
        valueGetter: (_value, row) => participationRatios.get(participationGroupKey(row)) ?? null,
        valueFormatter: (value: number | null) => value?.toFixed(2) ?? "",
        cellClassName: participationRatioCellClassName,
      },
      {
        field: "jobClass",
        headerName: "책임정도",
        width: 120,
        valueFormatter: (value) => formatReferenceLabel(jobClassLabelByCode, value),
      },
      { field: "compName", headerName: "참여회사", width: 150, align: "center", headerAlign: "center"},
      { field: "deptName", headerName: "참여부서", width: 130, align: "center", headerAlign: "center" },
      { field: "grade", headerName: "참여직급", width: 100, headerAlign: "center" },
      { field: "joinYn", headerName: "참여", width: 70, align: "center", headerAlign: "center" },
      { field: "returnYn", headerName: "신고", width: 70, align: "center", headerAlign: "center" },
      { field: "duty", headerName: "업무", width: 120, align: "center", headerAlign: "center" },
      { field: "jobPart", headerName: "직무분야", width: 130, align: "center", headerAlign: "center" },
      { field: "proPart", headerName: "전문분야", width: 130, align: "center", headerAlign: "center" },
      { field: "method", headerName: "수행방식", width: 110, align: "center", headerAlign: "center" },
      { field: "remark", headerName: "비고", minWidth: 160, flex: 0.7 },
      ];

      return columns.map((column) => ({
        ...column,
        ...(leftAlignedFields.has(column.field) ? {} : { align: "center", headerAlign: "center" }),
        rowSpanValueGetter: column.rowSpanValueGetter ?? ((_value, row) => row.id),
      }));
    },
    [jobClassLabelByCode, participationRatios],
  );

  if (!canRead) {
    return <Alert severity="warning">이력 조회 권한이 없습니다.</Alert>;
  }

  if (!engineerId) {
    return <Alert severity="info">기술인를 선택하면 이력을 조회할 수 있습니다.</Alert>;
  }

  if (rows.length === 0) {
    return <Alert severity="info">조회된 이력이 없습니다.</Alert>;
  }

  return (
    <>
      <EnterpriseDataGrid<CareerDetailRecord>
        columns={columns}
        disableVirtualization
        enableCellSelection={false}
        getRowId={(row) => `${row.seq}-${row.id}`}
        hideFooterSelectedRowCount
        onRowDoubleClick={(params: GridRowParams<CareerDetailRecord>) => {
          if (params.row.seq) {
            setDetailSeq(params.row.seq);
          }
        }}
        showPageNumbers
        pageSizeOptions={[25, 50, 100]}
        rows={rows}
        rowSpanning
        wrapperMinHeight={600}
        sx={{
          ...historyGridSx,
          ...participationRatioHighlightSx,
          height: 600,
          minHeight: 600,
          "& .MuiDataGrid-row:hover": { cursor: "pointer" },
        }}
      />
      <CompanyPerformanceDetailPopup onClose={() => setDetailSeq(null)} open={Boolean(detailSeq)} seq={detailSeq} />
    </>
  );
}
