"use client";

import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import { Box, Button, IconButton, Stack, Typography } from "@mui/material";
import { GridRowEditStopReasons, GridRowModes, useGridApiRef, type GridColDef, type GridRowModesModel } from "@mui/x-data-grid";
import { useMemo, useState } from "react";

import { ConfirmDeleteDialog } from "@/components/common/ConfirmActionDialog";
import { EnterpriseDataGrid } from "@/components/common/EnterpriseDataGrid";
import { useAppSnackbar } from "@/lib/providers/AppSnackbarProvider";
import type { WorkOverlapContactGroup } from "../api";
import { useWorkOverlapContractContacts, type WorkOverlapContactRow } from "../application/useWorkOverlapContractNotes";

type Props = {
  canAdd: boolean;
  canEdit: boolean;
  contractNo: string;
  deleteEnabled: boolean;
  enabled: boolean;
  group: WorkOverlapContactGroup;
  title: string;
};

const pageSizeOptions = [5, 10, 20];
const contactColumns: GridColDef<WorkOverlapContactRow>[] = [
  { field: "responsibility", headerName: "담당업무", editable: true, flex: 1.5, minWidth: 96 },
  { field: "department", headerName: "부서", editable: true, flex: 1, minWidth: 80 },
  { field: "name", headerName: "이름", editable: true, flex: 1, minWidth: 68 },
  { field: "phone", headerName: "전화번호", editable: true, flex: 1.5, minWidth: 104 },
];

function contactChanged(next: WorkOverlapContactRow, previous: WorkOverlapContactRow) {
  return next.responsibility !== previous.responsibility || next.department !== previous.department ||
    next.name !== previous.name || next.phone !== previous.phone;
}

export function WorkOverlapContractContactsGrid({ canAdd, canEdit, contractNo, deleteEnabled, enabled, group, title }: Props) {
  const { showError } = useAppSnackbar();
  const apiRef = useGridApiRef();
  const [pageModel, setPageModel] = useState({ page: 0, pageSize: pageSizeOptions[0] });
  const [draft, setDraft] = useState<WorkOverlapContactRow | null>(null);
  const [rowModes, setRowModes] = useState<GridRowModesModel>({});
  const [deleteTarget, setDeleteTarget] = useState<WorkOverlapContactRow | null>(null);
  const { contacts, save, remove } = useWorkOverlapContractContacts({
    contractNo, group, enabled, canCreate: canAdd, canUpdate: canEdit, deleteEnabled,
    page: pageModel.page, size: pageModel.pageSize,
  });
  const editingId = Object.keys(rowModes).find((id) => rowModes[id].mode === GridRowModes.Edit);
  const editing = editingId !== undefined;
  const columns = useMemo<GridColDef<WorkOverlapContactRow>[]>(() => [
    ...contactColumns,
    {
      field: "actions",
      headerName: "삭제",
      align: "center",
      headerAlign: "center",
      width: 44,
      sortable: false,
      renderCell: ({ hasFocus, row }) => (
        <IconButton
          aria-label={row.name ? `${row.name} 담당자 삭제` : "담당자 삭제"}
          disabled={!deleteEnabled || editing || remove.isPending || row.id < 0 || contacts.isPlaceholderData}
          onClick={() => setDeleteTarget(row)}
          size="small"
          tabIndex={hasFocus ? 0 : -1}
        >
          <DeleteOutlineOutlinedIcon fontSize="small" />
        </IconButton>
      ),
    },
  ], [contacts.isPlaceholderData, deleteEnabled, editing, remove.isPending]);

  const addContact = () => {
    const id = -1;
    setDraft({ id, responsibility: "", department: "", name: "", phone: "" });
    setPageModel((current) => ({ ...current, page: 0 }));
    setRowModes({ [id]: { mode: GridRowModes.Edit, fieldToFocus: "responsibility" } });
  };
  const finishEdit = (cancel: boolean) => {
    if (editingId === undefined) return;
    const id = Number(editingId);
    apiRef.current?.stopRowEditMode({ id, ignoreModifications: cancel });
    if (cancel && id < 0) setDraft(null);
  };

  const rows = useMemo(() => {
    const savedRows = contacts.data?.content ?? [];
    return draft ? [draft, ...savedRows] : savedRows;
  }, [contacts.data, draft]);

  return (
    <Box sx={{ display: "grid", gap: 0.75, gridTemplateRows: "auto minmax(0, 1fr)", minWidth: 0 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between" }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{title}</Typography>
        {editing ? (
          <Stack direction="row" spacing={0.5} onMouseDown={(event) => event.preventDefault()}>
            <Button disabled={save.isPending} onClick={() => finishEdit(true)} size="small">취소</Button>
            <Button disabled={save.isPending} onClick={() => finishEdit(false)} size="small" variant="contained">저장</Button>
          </Stack>
        ) : (
          <Button aria-label={`${title} 추가`} disabled={!canAdd || save.isPending || Boolean(draft)}
            onClick={addContact} size="small" startIcon={<AddOutlinedIcon />} variant="outlined">
            추가
          </Button>
        )}
      </Stack>
      <Box
        sx={{
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 1,
          minHeight: 148,
          minWidth: 0,
          overflow: "hidden",
        }}
      >
        <EnterpriseDataGrid<WorkOverlapContactRow>
          apiRef={apiRef}
          aria-label={title}
          columnHeaderHeight={30}
          columns={columns}
          confirmProcessRowUpdate={(next, previous) => next.id > 0 && contactChanged(next, previous) ? {
            confirmLabel: "저장", message: "담당자 정보를 수정하시겠습니까?", targetLabel: previous.name, title: "담당자 수정",
          } : null}
          disableColumnMenu
          disableColumnSorting
          editMode="row"
          hideFooter={!contractNo}
          isCellEditable={({ row }) => row.id < 0 ? canAdd : canEdit && !draft && !contacts.isPlaceholderData}
          isNewRow={(row) => row.id < 0}
          loading={contacts.isFetching && !draft}
          localeText={{ noRowsLabel: contacts.error?.message ?? (contractNo ? "등록된 담당자가 없습니다." : "계약을 먼저 저장해 주세요.") }}
          onNewRowEditCancel={(_row, params, event) => {
            if (params.reason === GridRowEditStopReasons.rowFocusOut) {
              event.defaultMuiPrevented = true;
              return true;
            }
            setDraft(null);
          }}
          onPaginationModelChange={(model) => { if (!editing && !save.isPending) setPageModel(model); }}
          onProcessRowUpdateError={(error) => showError(error instanceof Error ? error.message : "담당자 정보를 저장하지 못했습니다.")}
          onRowModesModelChange={setRowModes}
          pageSizeOptions={pageSizeOptions}
          paginationMode="server"
          paginationModel={pageModel}
          processRowUpdate={async (next, previous) => {
            if (next.id > 0 && !contactChanged(next, previous)) return previous;
            const saved = await save.mutateAsync(next);
            if (next.id > 0) return saved;
            setDraft(null);
            return { ...next, _action: "delete" };
          }}
          readOnly={!canEdit && !canAdd}
          rowCount={(contacts.data?.totalElements ?? 0) + (draft ? 1 : 0)}
          rowHeight={30}
          rowModesModel={rowModes}
          rowSelection={false}
          rows={rows}
          showPageNumbers
          showToolbar={false}
          wrapperMinHeight="100%"
          sx={{ border: 0, "--DataGrid-overlayHeight": "48px", "& .MuiDataGrid-footerContainer": { overflowX: "auto" } }}
        />
      </Box>
      <ConfirmDeleteDialog
        message="선택한 담당자를 목록에서 삭제하시겠습니까?"
        onClose={() => setDeleteTarget(null)}
        loading={remove.isPending}
        onConfirm={() => deleteTarget && remove.mutate(deleteTarget.id, {
          onSuccess: () => setDeleteTarget(null),
          onError: (error) => showError(error.message),
        })}
        open={Boolean(deleteTarget)}
        targetLabel={deleteTarget?.name || undefined}
        title={`${title} 삭제`}
      />
    </Box>
  );
}
