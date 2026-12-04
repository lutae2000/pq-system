"use client";

import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import { Box, Button, IconButton, Stack } from "@mui/material";
import { GridRowEditStopReasons, GridRowModes, useGridApiRef, type GridColDef, type GridRowModesModel } from "@mui/x-data-grid";
import { useMemo, useState } from "react";

import { ConfirmDeleteDialog } from "@/components/common/ConfirmActionDialog";
import { DEFAULT_GRID_PAGE_SIZE, EnterpriseDataGrid } from "@/components/common/EnterpriseDataGrid";
import { useAuthSession } from "@/lib/auth/useAuthSession";
import { useAppSnackbar } from "@/lib/providers/AppSnackbarProvider";
import { useWorkOverlapContractTeamComments, type WorkOverlapTeamCommentRow } from "../application/useWorkOverlapContractNotes";
import { WorkOverlapContractDetailSection } from "./WorkOverlapContractDetailSection";

type Props = {
  canAdd: boolean;
  canDelete: boolean;
  canEdit: boolean;
  contractNo: string;
  enabled: boolean;
};

const pageSizeOptions = [25, 50, DEFAULT_GRID_PAGE_SIZE];
const dateTimeFormatter = new Intl.DateTimeFormat("sv-SE", {
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  hourCycle: "h23", timeZone: "Asia/Seoul",
});

const commentColumns: GridColDef<WorkOverlapTeamCommentRow>[] = [
  { field: "author", headerName: "담당자", flex: 0.45, minWidth: 50 },
  { field: "comment", headerName: "코멘트", editable: true, flex: 2.5, minWidth: 122 },
  {
    field: "commentedAt",
    headerName: "일시",
    align: "center",
    headerAlign: "center",
    width: 146,
    valueFormatter: (value: Date) => value ? dateTimeFormatter.format(value) : "",
  },
];

function commentChanged(next: WorkOverlapTeamCommentRow, previous: WorkOverlapTeamCommentRow) {
  return next.comment !== previous.comment;
}

export function WorkOverlapContractTeamCommentsGrid({ canAdd, canDelete, canEdit, contractNo, enabled }: Props) {
  const { showError } = useAppSnackbar();
  const session = useAuthSession();
  const author = session?.userName?.trim() ?? "";
  const apiRef = useGridApiRef();
  const [pageModel, setPageModel] = useState({ page: 0, pageSize: DEFAULT_GRID_PAGE_SIZE });
  const [draft, setDraft] = useState<WorkOverlapTeamCommentRow | null>(null);
  const [rowModes, setRowModes] = useState<GridRowModesModel>({});
  const [deleteTarget, setDeleteTarget] = useState<WorkOverlapTeamCommentRow | null>(null);
  const { comments, save, remove } = useWorkOverlapContractTeamComments({
    contractNo, enabled, canCreate: canAdd, canUpdate: canEdit, canDelete,
    viewer: session?.employeeNo || session?.loginId || "", page: pageModel.page, size: pageModel.pageSize,
  });
  const editingId = Object.keys(rowModes).find((id) => rowModes[id].mode === GridRowModes.Edit);
  const editing = editingId !== undefined;
  const columns = useMemo<GridColDef<WorkOverlapTeamCommentRow>[]>(() => [
    ...commentColumns,
    {
      field: "actions",
      headerName: "삭제",
      align: "center",
      headerAlign: "center",
      width: 44,
      renderCell: ({ hasFocus, row }) => (
        <IconButton
          aria-label={`${row.author} 팀 코멘트 삭제`}
          disabled={!enabled || row.id < 0 || !(row.ownedByCurrentUser || canDelete)
            || editing || save.isPending || remove.isPending || comments.isPlaceholderData}
          onClick={() => setDeleteTarget(row)}
          size="small"
          tabIndex={hasFocus ? 0 : -1}
        >
          <DeleteOutlineOutlinedIcon fontSize="small" />
        </IconButton>
      ),
    },
  ], [canDelete, comments.isPlaceholderData, editing, enabled, remove.isPending, save.isPending]);
  const addComment = () => {
    const id = -1;
    setDraft({ id, author, comment: "", commentedAt: new Date(), ownedByCurrentUser: false });
    setPageModel((current) => ({ ...current, page: 0 }));
    setRowModes({ [id]: { mode: GridRowModes.Edit, fieldToFocus: "comment" } });
  };
  const finishEdit = (cancel: boolean) => {
    if (editingId === undefined) return;
    const id = Number(editingId);
    apiRef.current?.stopRowEditMode({ id, ignoreModifications: cancel });
    if (cancel && id < 0) setDraft(null);
  };
  const rows = useMemo(() => {
    const savedRows = comments.data?.content ?? [];
    return draft ? [draft, ...savedRows] : savedRows;
  }, [comments.data, draft]);

  return (
    <WorkOverlapContractDetailSection
      title="팀 코멘트"
      action={editing ? (
        <Stack direction="row" spacing={0.5} onMouseDown={(event) => event.preventDefault()}>
          <Button disabled={save.isPending} onClick={() => finishEdit(true)} size="small">취소</Button>
          <Button disabled={save.isPending} onClick={() => finishEdit(false)} size="small" variant="contained">저장</Button>
        </Stack>
      ) : (
        <Button
          aria-label="팀 코멘트 추가"
          disabled={!canAdd || !author || save.isPending || Boolean(draft)}
          onClick={addComment}
          size="small"
          startIcon={<AddOutlinedIcon />}
          sx={{ minWidth: 72 }}
          variant="outlined"
        >
          추가
        </Button>
      )}
    >
      <Box
        sx={{
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 1,
          minHeight: 188,
          minWidth: 0,
          overflow: "hidden",
        }}
      >
        <EnterpriseDataGrid<WorkOverlapTeamCommentRow>
          apiRef={apiRef}
          aria-label="팀 코멘트"
          columnHeaderHeight={30}
          columns={columns}
          confirmProcessRowUpdate={(next, previous) => next.id > 0 && commentChanged(next, previous) ? {
            confirmLabel: "저장", message: "팀 코멘트를 수정하시겠습니까?", targetLabel: previous.author, title: "팀 코멘트 수정",
          } : null}
          disableColumnMenu
          disableColumnSorting
          editMode="row"
          hideFooter={!contractNo}
          isCellEditable={({ row }) => row.id < 0 ? canAdd : canEdit && row.ownedByCurrentUser && !draft && !comments.isPlaceholderData}
          isNewRow={(row) => row.id < 0}
          loading={comments.isFetching && !draft}
          localeText={{ noRowsLabel: comments.error?.message ?? (contractNo ? "등록된 코멘트가 없습니다." : "계약을 먼저 저장해 주세요.") }}
          onNewRowEditCancel={(_row, params, event) => {
            if (params.reason === GridRowEditStopReasons.rowFocusOut) {
              event.defaultMuiPrevented = true;
              return true;
            }
            setDraft(null);
          }}
          onPaginationModelChange={(model) => { if (!editing && !save.isPending) setPageModel(model); }}
          onProcessRowUpdateError={(error) => showError(error instanceof Error ? error.message : "팀 코멘트를 저장하지 못했습니다.")}
          onRowModesModelChange={setRowModes}
          pageSizeOptions={pageSizeOptions}
          paginationMode="server"
          paginationModel={pageModel}
          processRowUpdate={async (next, previous) => {
            if (next.id > 0 && !commentChanged(next, previous)) return previous;
            const saved = await save.mutateAsync(next);
            if (next.id > 0) return saved;
            setDraft(null);
            return { ...next, _action: "delete" };
          }}
          readOnly={!canEdit && !canAdd}
          rowCount={(comments.data?.totalElements ?? 0) + (draft ? 1 : 0)}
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
        message="선택한 팀 코멘트를 삭제하시겠습니까?"
        onClose={() => setDeleteTarget(null)}
        loading={remove.isPending}
        onConfirm={() => deleteTarget && remove.mutate(deleteTarget, {
          onSuccess: () => setDeleteTarget(null),
          onError: (error) => showError(error.message),
        })}
        open={Boolean(deleteTarget)}
        targetLabel={deleteTarget?.author}
        title="팀 코멘트 삭제"
      />
    </WorkOverlapContractDetailSection>
  );
}
