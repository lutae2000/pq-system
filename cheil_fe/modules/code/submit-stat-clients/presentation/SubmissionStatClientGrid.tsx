import { Chip } from "@mui/material";
import type { GridColDef, GridPaginationModel, GridRowSelectionModel } from "@mui/x-data-grid";
import { useMemo } from "react";
import { EnterpriseDataGrid } from "@/components/common/EnterpriseDataGrid";
import type { SubmissionStatClient } from "../domain/models";

type Props = {
  clients: SubmissionStatClient[];
  loading: boolean;
  total: number;
  pagination: GridPaginationModel;
  selectedCode?: string;
  onPaginationChange: (pagination: GridPaginationModel) => void;
  onSelectClient: (client: SubmissionStatClient) => void;
};

const pageSizeOptions = [20, 50, 100];
const getRowId = (client: SubmissionStatClient) => client.code;

const columns: GridColDef<SubmissionStatClient>[] = [
  { field: "code", headerName: "코드", width: 120, align: "center", headerAlign: "center" },
  { field: "clientName", headerName: "발주처명", flex: 1, minWidth: 160, align: "center", headerAlign: "center" },
  { field: "sortOrder", headerName: "정렬순서", type: "number", width: 110, align: "center", headerAlign: "center" },
  {
    field: "enabled",
    headerName: "사용여부",
    align: "center",
    headerAlign: "center",
    width: 110,
    valueFormatter: (enabled: boolean) => enabled ? "사용" : "미사용",
    renderCell: ({ row }) => row.enabled ? <Chip color="success" label="사용" size="small" /> : "미사용",
  },
];

export function SubmissionStatClientGrid({
  clients, loading, total, pagination, selectedCode, onPaginationChange, onSelectClient,
}: Props) {
  const selection = useMemo<GridRowSelectionModel>(
    () => ({ type: "include", ids: new Set(selectedCode ? [selectedCode] : []) }),
    [selectedCode],
  );

  return (
    <EnterpriseDataGrid
      aria-label="제출현황 통계 발주처"
      columns={columns}
      disableColumnMenu
      disableColumnSorting
      getRowId={getRowId}
      hideFooterSelectedRowCount
      keepNonExistentRowsSelected
      loading={loading}
      localeText={{ noRowsLabel: "등록된 발주처가 없습니다." }}
      onCellKeyDown={({ row }, event) => {
        if (event.key === "Enter") onSelectClient(row);
      }}
      onPaginationModelChange={onPaginationChange}
      onRowClick={({ row }) => onSelectClient(row)}
      paginationMode="server"
      paginationModel={pagination}
      pageSizeOptions={pageSizeOptions}
      rowCount={total}
      rowSelectionModel={selection}
      rows={clients}
      showToolbar={false}
      wrapperMinHeight="clamp(440px, calc(100dvh - 280px), 760px)"
      sx={{ "& .MuiDataGrid-row:hover": { cursor: "pointer" } }}
    />
  );
}
