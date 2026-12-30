import { GridDateEditInput } from "@/components/common/GridDateEditInput";
import { DateInput } from "@/components/common/DateTimeInput";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import SwapHorizOutlinedIcon from "@mui/icons-material/SwapHorizOutlined";
import CloseFullscreenOutlinedIcon from "@mui/icons-material/CloseFullscreenOutlined";
import OpenInFullOutlinedIcon from "@mui/icons-material/OpenInFullOutlined";
import HelpOutlineOutlinedIcon from "@mui/icons-material/HelpOutlineOutlined";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Chip,
  createFilterOptions,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  GridEditInputCell,
  GridRowModes,
  useGridApiRef,
  type GridColDef,
  type GridColumnGroupingModel,
  type GridRenderEditCellParams,
  type GridRowId,
  type GridRowParams,
  type GridRowSelectionModel,
  type GridRowModesModel,
} from "@mui/x-data-grid";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { ConfirmDeleteDialog } from "@/components/common/ConfirmActionDialog";
import { AutoCompleteField } from "@/components/common/AutoCompleteField";
import { EnterpriseDataGrid } from "@/components/common/EnterpriseDataGrid";
import { FileActionCard } from "@/components/common/FileActionCard";
import { standardFieldSx } from "@/components/common/FormControls";
import { useTabQueryEnabled } from "@/components/layout/TabActivityContext";
import { useAppSnackbar } from "@/lib/providers/AppSnackbarProvider";
import { useCurrentMenuPermission } from "@/lib/permissions/useCurrentMenuPermission";
import { parseDateInput, todayLocalDate, toCompactDate } from "@/modules/common/formatters";
import { formatReferenceLabel } from "@/modules/common/reference/referenceFormat";
import {
  useCommonCodeLevel3Options,
} from "@/modules/common/reference/useReferenceOptions";
import {
  type WorkOverlapContractEngineerCandidate,
  type WorkOverlapContractEngineerHistoryRecord,
  type WorkOverlapContractEngineerRecord,
  type WorkOverlapSuspension,
  type WorkOverlapContractRecord,
} from "@/modules/work-overlap/contracts/api";
import { normalizeDateValue, toEngineerRequest, toInlineEngineerUpdate } from "@/modules/work-overlap/contracts/application/mapper";
import { useWorkOverlapContractDetailMutations } from "@/modules/work-overlap/contracts/application/useWorkOverlapContractDetailMutations";
import { useWorkOverlapContractDetailQueries } from "@/modules/work-overlap/contracts/application/useWorkOverlapContractDetailQueries";
import { WorkOverlapContractContactsGrid } from "@/modules/work-overlap/contracts/presentation/WorkOverlapContractContactsGrid";
import { WorkOverlapContractDetailSection as Section } from "@/modules/work-overlap/contracts/presentation/WorkOverlapContractDetailSection";
import { WorkOverlapContractStatusChip } from "@/modules/work-overlap/contracts/presentation/WorkOverlapContractStatusChip";
import { WorkOverlapContractTeamCommentsGrid } from "@/modules/work-overlap/contracts/presentation/WorkOverlapContractTeamCommentsGrid";
import {
  WorkOverlapContractEngineerChangeDialog,
  type EngineerChangeDraft,
  type EngineerChangeFormValues,
} from "@/modules/work-overlap/contracts/WorkOverlapContractEngineerChangeDialog";
import {
  defaultWorkOverlapContractRecord,
  formatDateInputValue,
  formatNumberText,
  normalizeNumberInputValue,
  toWorkOverlapContractRequest,
  workOverlapServiceTypeOptions,
} from "@/modules/work-overlap/contracts/workOverlapContractForm";

type WorkOverlapContractDetailDialogProps = {
  deleting?: boolean;
  deleteDisabled?: boolean;
  onClose: () => void;
  onDelete?: (record: WorkOverlapContractRecord) => void;
  onSave: (payload: WorkOverlapContractSavePayload) => void;
  open: boolean;
  record: WorkOverlapContractRecord | null;
  saveDisabled?: boolean;
  saving?: boolean;
};

export type WorkOverlapContractSavePayload = {
  record: WorkOverlapContractRecord;
};

type FieldOption = {
  label: string;
  value: string;
};

const toText = (value: string | null | undefined) => value ?? "";

const WORK_OVERLAP_CONTRACT_ATTACHMENT_OWNER_TYPE = "WORK_OVERLAP_CONTRACT";
const WORK_OVERLAP_CONTRACT_EVIDENCE_ATTACHMENT_TYPE = "EVIDENCE";
const WORK_OVERLAP_CONTRACT_PARTICIPANT_LIST_ATTACHMENT_TYPE =
  "PARTICIPANT_LIST";

const getTodayYmdValue = () => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}${month}${day}`;
};

const tempId = () => -Date.now();

const formatDisplayDate = (value: string | null | undefined) => {
  const normalized = toText(value).replace(/\D/g, "").slice(0, 8);
  if (normalized.length === 8) {
    return `${normalized.slice(0, 4)}-${normalized.slice(4, 6)}-${normalized.slice(6, 8)}`;
  }
  return toText(value);
};

const engineerRowId = (row: WorkOverlapContractEngineerRecord) =>
  row.id ?? row.tempRowId ?? "";

const engineerName = (engineer: WorkOverlapContractEngineerCandidate) =>
  toText(engineer.name).trim() || engineer.engineerId;

const engineerOptionLabel = (engineer: WorkOverlapContractEngineerCandidate) => {
  const name = engineerName(engineer);
  const birthDate = formatDateInputValue(engineer.birthDate);
  return birthDate ? `${name}(${birthDate})` : name;
};

const filterEngineerOptions = createFilterOptions({ stringify: engineerOptionLabel });

const historyColumns: GridColDef<WorkOverlapContractEngineerHistoryRecord>[] = [
  {
    field: "changedAt",
    headerName: "변경일",
    align: "center",
    headerAlign: "center",
    width: 112,
    valueGetter: (_value, row) => formatDisplayDate(row.changedAt),
  },
  {
    field: "beforeEngineerName",
    headerName: "기술인",
    align: "center",
    headerAlign: "center",
    width: 112,
    valueGetter: (_value, row) => toText(row.beforeEngineerName) || "-",
  },
  {
    field: "beforeEngineerBirthDate",
    headerName: "생년월일",
    width: 112,
    align: "center",
    headerAlign: "center",
    valueGetter: (_value, row) => formatDisplayDate(row.beforeEngineerBirthDate) || "-",
  },
  {
    field: "beforeField",
    headerName: "분야",
    width: 100,
  },
  {
    field: "beforeParticipationType",
    headerName: "참여구분",
    width: 100,
  },
  {
    field: "beforeParticipationStartDate",
    headerName: "참여시작일",
    width: 112,
    align: "center",
    headerAlign: "center",
    valueGetter: (_value, row) => formatDisplayDate(row.beforeParticipationStartDate),
  },
  {
    field: "beforeParticipationEndDate",
    headerName: "참여종료일",
    width: 112,
    align: "center",
    headerAlign: "center",
    valueGetter: (_value, row) => formatDisplayDate(row.beforeParticipationEndDate),
  },
  {
    field: "afterEngineerName",
    headerName: "기술인",
    align: "center",
    headerAlign: "center",
    headerClassName: "engineer-history-group-divider",
    width: 112,
    valueGetter: (_value, row) => toText(row.afterEngineerName) || "-",
  },
  {
    field: "afterEngineerBirthDate",
    headerName: "생년월일",
    width: 112,
    align: "center",
    headerAlign: "center",
    valueGetter: (_value, row) => formatDisplayDate(row.afterEngineerBirthDate) || "-",
  },
  {
    field: "afterField",
    headerName: "분야",
    width: 100,
  },
  {
    field: "afterParticipationType",
    headerName: "참여구분",
    width: 100,
  },
  {
    field: "afterParticipationStartDate",
    headerName: "참여시작일",
    width: 112,
    align: "center",
    headerAlign: "center",
    valueGetter: (_value, row) => formatDisplayDate(row.afterParticipationStartDate),
  },
  {
    field: "afterParticipationEndDate",
    headerName: "참여종료일",
    width: 112,
    align: "center",
    headerAlign: "center",
    valueGetter: (_value, row) => formatDisplayDate(row.afterParticipationEndDate),
  },
  { field: "changeContent", headerName: "변경내용", flex: 1.0, minWidth: 140 },
];

const historyColumnGroups: GridColumnGroupingModel = [
  {
    groupId: "before",
    headerName: "변경 전",
    headerAlign: "center",
    headerClassName: "engineer-history-before-header",
    children: [
      { field: "beforeEngineerName" },
      { field: "beforeEngineerBirthDate" },
      { field: "beforeField" },
      { field: "beforeParticipationType" },
      { field: "beforeParticipationStartDate" },
      { field: "beforeParticipationEndDate" },
    ],
  },
  {
    groupId: "after",
    headerName: "변경 후",
    headerAlign: "center",
    headerClassName: "engineer-history-after-header engineer-history-group-divider",
    children: [
      { field: "afterEngineerName" },
      { field: "afterEngineerBirthDate" },
      { field: "afterField" },
      { field: "afterParticipationType" },
      { field: "afterParticipationStartDate" },
      { field: "afterParticipationEndDate" },
    ],
  },
];

const periodHistoryGridMinHeight = 208;
const remainingDaysFieldWidth = 120;
const engineerGridHeight = { min: 360, offset: 480, max: 900 };
const newSuspensionRowId = -1;
const emptySuspension = { stopStartDate: "", stopEndDate: "", restartDate: "" };
const suspensionDateColumns = [
  ["stopStartDate", "중지 시작일"],
  ["stopEndDate", "중지 종료일"],
  ["restartDate", "재개일"],
] as const;
type SuspensionDateField = (typeof suspensionDateColumns)[number][0];
const periodHistoryDateInputSx = {
  "& .MuiInputBase-root": { height: 26, minHeight: 0, pr: 0.5 },
  "& .MuiInputBase-input": { fontSize: 13, px: 0.75, py: 0, textAlign: "center" },
  "& .MuiInputAdornment-root": { ml: 0 },
  "& .MuiIconButton-root": { mr: 0, p: 0.25 },
} as const;

function EngineerAutocompleteEditCell({
  loading,
  onSearch,
  onSelect,
  options,
  params,
}: {
  loading: boolean;
  onSearch: (keyword: string) => void;
  onSelect: (
    rowId: GridRowId,
    engineer: WorkOverlapContractEngineerCandidate | null,
  ) => void;
  options: WorkOverlapContractEngineerCandidate[];
  params: GridRenderEditCellParams<
    WorkOverlapContractEngineerRecord,
    string | null
  >;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { hasFocus } = params;
  useLayoutEffect(() => {
    if (hasFocus) inputRef.current?.focus();
  }, [hasFocus]);

  const selected =
    options.find((option) => option.engineerId === toText(params.value)) ??
    (toText(params.value)
      ? {
          birthDate: params.row.birthDate,
          engineerId: toText(params.value),
          field: params.row.field,
          name: params.row.name,
        }
      : null);

  return (
    <Autocomplete
      autoHighlight
      disablePortal
      filterOptions={filterEngineerOptions}
      forcePopupIcon={false}
      fullWidth
      getOptionKey={(option) => option.engineerId}
      getOptionLabel={engineerName}
      isOptionEqualToValue={(option, value) =>
        option.engineerId === value.engineerId
      }
      loading={loading}
      onChange={(event, nextValue) => {
        void params.api.setEditCellValue(
          {
            id: params.id,
            field: "engineerId",
            value: nextValue?.engineerId ?? "",
          },
          event,
        );
        void params.api.setEditCellValue(
          { id: params.id, field: "name", value: nextValue?.name ?? "" },
          event,
        );
        void params.api.setEditCellValue(
          {
            id: params.id,
            field: "birthDate",
            value: nextValue?.birthDate ?? "",
          },
          event,
        );
        void params.api.setEditCellValue(
          { id: params.id, field: "field", value: nextValue?.field ?? "" },
          event,
        );
        onSelect(params.id, nextValue);
      }}
      onInputChange={(_event, nextInputValue, reason) => {
        if (reason === "input") {
          onSearch(nextInputValue);
        }
      }}
      options={options}
      slotProps={{ popper: { sx: { minWidth: 160 } } }}
      renderOption={({ key, ...optionProps }, option) => (
        <li key={key} {...optionProps}>{engineerOptionLabel(option)}</li>
      )}
      renderInput={(inputParams) => (
        <TextField
          {...inputParams}
          inputRef={inputRef}
          size="small"
          variant="standard"
          slotProps={{
            ...inputParams.slotProps,
            input: { ...inputParams.slotProps.input, disableUnderline: true, endAdornment: null },
            htmlInput: {
              ...inputParams.slotProps.htmlInput,
              "aria-label": "참여기술인 이름",
              title: selected ? engineerName(selected) : undefined,
            },
          }}
          sx={{
            "& .MuiInputBase-root.MuiAutocomplete-inputRoot": { p: 0 },
            "& .MuiAutocomplete-inputRoot .MuiAutocomplete-input": { px: 0.5, py: 0, fontSize: 13, textAlign: "center" },
          }}
        />
      )}
      value={selected}
    />
  );
}

function YmdEditCell(
  params: GridRenderEditCellParams<
    WorkOverlapContractEngineerRecord,
    string | null
  >,
) {
  return <GridDateEditInput params={params} />;
}

function CheckboxEditCell(
  params: GridRenderEditCellParams<
    WorkOverlapContractEngineerRecord,
    boolean | null
  >,
) {
  return (
    <Box
      sx={{
        alignItems: "center",
        display: "flex",
        height: "100%",
        justifyContent: "center",
      }}
    >
      <Checkbox
        checked={Boolean(params.value)}
        onChange={(event) => {
          void params.api.setEditCellValue(
            { id: params.id, field: params.field, value: event.target.checked },
            event,
          );
        }}
        size="small"
      />
    </Box>
  );
}

function FieldAutocompleteEditCell({
  options,
  params,
}: {
  options: FieldOption[];
  params: GridRenderEditCellParams<
    WorkOverlapContractEngineerRecord,
    string | null
  >;
}) {
  const field = toText(params.value);
  const selected =
    options.find((option) => option.value === field || option.label === field) ??
    (field ? { label: field, value: field } : null);
  const fieldOptions = selected
    ? [{ label: "선택 해제", value: "" }, ...options]
    : options;

  return (
    <Autocomplete
      autoHighlight
      disableClearable={selected !== null}
      disablePortal
      fullWidth
      getOptionKey={(option) => option.value}
      getOptionLabel={(option) => option.label}
      isOptionEqualToValue={(option, value) => option.value === value.value}
      onChange={(event, nextValue) => {
        void params.api.setEditCellValue(
          { id: params.id, field: params.field, value: nextValue?.value ? nextValue.label : "" },
          event,
        );
      }}
      options={fieldOptions}
      renderInput={(inputParams) => (
        <TextField
          {...inputParams}
          autoFocus={params.hasFocus}
          size="small"
          sx={standardFieldSx}
        />
      )}
      value={selected}
    />
  );
}

const DetailRow = ({
  alignItems = "stretch",
  desktopColumns = "minmax(0, 1fr) minmax(380px, 0.84fr)",
  expandRight = false,
  left,
  right,
}: {
  alignItems?: "start" | "stretch";
  desktopColumns?: string;
  expandRight?: boolean;
  left: ReactNode;
  right?: ReactNode;
}) => (
  <Box
    sx={{
      alignItems,
      display: "grid",
      gap: 2.25,
      gridTemplateColumns: {
        xs: "1fr",
        md: desktopColumns,
      },
    }}
  >
    <Box
      sx={{
        display: "grid",
        minWidth: 0,
        ...(expandRight && {
          gridArea: { md: "1 / 1 / 2 / 2" },
          visibility: { md: "hidden" },
        }),
      }}
    >
      {left}
    </Box>
    {right ? (
      <Box
        sx={{
          display: "grid",
          minWidth: 0,
          ...(expandRight && { gridArea: { md: "1 / 1 / 2 / -1" } }),
        }}
      >
        {right}
      </Box>
    ) : null}
  </Box>
);

export function WorkOverlapContractDetailDialog({
  deleting = false,
  deleteDisabled = false,
  onClose,
  onDelete,
  onSave,
  open,
  record,
  saveDisabled = false,
  saving = false,
}: WorkOverlapContractDetailDialogProps) {
  const { showError } = useAppSnackbar();
  const { canCreate, canDelete, canRead, canUpdate } =
    useCurrentMenuPermission();
  const [draft, setDraft] = useState<WorkOverlapContractRecord>(
    () => record ?? defaultWorkOverlapContractRecord(),
  );
  const [newRows, setNewRows] = useState<WorkOverlapContractEngineerRecord[]>(
    [],
  );
  const [sequenceInputOverride, setSequenceInputOverride] = useState<boolean>();
  const [rowModesModel, setRowModesModel] = useState<GridRowModesModel>({});
  const [rowSelectionModel, setRowSelectionModel] =
    useState<GridRowSelectionModel>({ ids: new Set(), type: "include" });
  const [engineerKeyword, setEngineerKeyword] = useState("");
  const [debouncedEngineerKeyword, setDebouncedEngineerKeyword] = useState("");
  const [changeDraft, setChangeDraft] = useState<EngineerChangeDraft | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] =
    useState<WorkOverlapContractEngineerRecord | null>(null);
  const [historySelectionModel, setHistorySelectionModel] =
    useState<GridRowSelectionModel>({ ids: new Set(), type: "include" });
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const historyPanelId = useId();
  const [historyDeleteTarget, setHistoryDeleteTarget] =
    useState<WorkOverlapContractEngineerHistoryRecord | null>(null);
  const [periodHistorySelectionModel, setPeriodHistorySelectionModel] =
    useState<GridRowSelectionModel>({ ids: new Set(), type: "include" });
  const [periodHistoryDeleteTarget, setPeriodHistoryDeleteTarget] =
    useState<WorkOverlapSuspension | null>(null);
  const periodHistoryGridApi = useGridApiRef();
  const [suspensionDraft, setSuspensionDraft] = useState<
    (typeof emptySuspension & { id: number; focusField: SuspensionDateField }) | null
  >(null);
  const isEdit = Boolean(draft.contractNo);
  const contractNo = draft.contractNo;
  const notesEnabled = useTabQueryEnabled(open && canRead);
  const canManageNotes = notesEnabled && Boolean(contractNo) && !saving;
  useEffect(() => {
    const timeoutId = window.setTimeout(
      () => setDebouncedEngineerKeyword(engineerKeyword.trim()),
      250,
    );
    return () => window.clearTimeout(timeoutId);
  }, [engineerKeyword]);

  const {
    contractQuery,
    engineerCandidatesQuery,
    engineersQuery,
    historiesQuery,
    periodHistoriesQuery,
    remainingDaysQuery,
  } = useWorkOverlapContractDetailQueries({
    canRead,
    contractNo,
    constructionCompleteDate: draft.constructionCompleteDate,
    managementServiceCompleteDate: draft.managementServiceCompleteDate,
    enabled: open,
    engineerKeyword: debouncedEngineerKeyword,
  });
  const originalRecord = contractQuery.data ?? record;

  useEffect(() => {
    if (!open) {
      return;
    }

    if (originalRecord) {
      // 팝업을 다시 열 때 그리드 행의 오래된 값 대신 상세 조회 결과를 반영한다.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDraft(originalRecord);
    }
  }, [open, originalRecord]);

  const { labelByValue: specialtyFieldLabelByCode, options: fieldOptions } = useCommonCodeLevel3Options(
    "PQ",
    "PA",
    { useYn: "Y" },
    { enabled: open && canRead },
  );
  const formatFieldLabel = useCallback(
    (value: string | null | undefined) => formatReferenceLabel(specialtyFieldLabelByCode, value),
    [specialtyFieldLabelByCode],
  );
  const engineerCandidates = useMemo(() => {
    const candidateMap = new Map<
      string,
      WorkOverlapContractEngineerCandidate
    >();
    (engineerCandidatesQuery.data ?? []).forEach((engineer) => {
      if (engineer.engineerId && !candidateMap.has(engineer.engineerId)) {
        candidateMap.set(engineer.engineerId, { ...engineer, field: formatFieldLabel(engineer.field) });
      }
    });
    return [...candidateMap.values()];
  }, [engineerCandidatesQuery.data, formatFieldLabel]);
  const engineerRows = useMemo(() => {
    const rowMap = new Map<string, WorkOverlapContractEngineerRecord>();
    [...newRows, ...(engineersQuery.data ?? [])].forEach((row) => {
      const rowId = String(engineerRowId(row));
      if (rowId && !rowMap.has(rowId)) {
        rowMap.set(rowId, row);
      }
    });
    return [...rowMap.values()];
  }, [engineersQuery.data, newRows]);
  const hasSavedSequence = engineersQuery.data?.some((row) => row.sequenceNo != null && row.sequenceNo > 0) ?? false;
  const sequenceInputEnabled = sequenceInputOverride ?? hasSavedSequence;
  const loadingInitialEngineers = engineersQuery.isFetching && !engineersQuery.isFetchedAfterMount;
  const historyRows = useMemo(
    () => historiesQuery.data ?? [],
    [historiesQuery.data],
  );
  const periodHistoryRows = useMemo(
    () => periodHistoriesQuery.data ?? [],
    [periodHistoriesQuery.data],
  );
  const visiblePeriodHistoryRows = useMemo(
    () => suspensionDraft?.id === newSuspensionRowId
      ? [{ id: newSuspensionRowId, rowNo: null, ...emptySuspension }, ...periodHistoryRows]
      : periodHistoryRows,
    [periodHistoryRows, suspensionDraft?.id],
  );
  const latestSuspension = periodHistoriesQuery.data ? periodHistoryRows.at(-1) ?? null : undefined;
  const today = todayLocalDate();
  const remainDate = remainingDaysQuery.data?.remainDate;
  const selectedHistory = useMemo(() => {
    const selectedIds = historySelectionModel.ids;
    return (
      historyRows.find((row) => {
        return historySelectionModel.type === "include"
          ? selectedIds.has(row.id)
          : !selectedIds.has(row.id);
      }) ?? null
    );
  }, [historyRows, historySelectionModel]);
  const selectedPeriodHistory = useMemo(() => {
    const selectedIds = periodHistorySelectionModel.ids;
    return (
      periodHistoryRows.find((row) => {
        return periodHistorySelectionModel.type === "include"
          ? selectedIds.has(row.id)
          : !selectedIds.has(row.id);
      }) ?? null
    );
  }, [periodHistoryRows, periodHistorySelectionModel]);
  const selectedEngineer = useMemo(() => {
    const selectedIds = rowSelectionModel.ids;
    return (
      engineerRows.find((row) => {
        const rowId = engineerRowId(row);
        return rowSelectionModel.type === "include"
          ? selectedIds.has(rowId ?? "")
          : !selectedIds.has(rowId ?? "");
      }) ?? null
    );
  }, [engineerRows, rowSelectionModel]);
  const hasContractChanges = useMemo(() => {
    const original = originalRecord ?? defaultWorkOverlapContractRecord();
    return JSON.stringify(toWorkOverlapContractRequest(draft)) !==
      JSON.stringify(toWorkOverlapContractRequest(original));
  }, [draft, originalRecord]);

  const updateField = <Key extends keyof WorkOverlapContractRecord>(
    field: Key,
    value: WorkOverlapContractRecord[Key],
  ) => {
    setDraft((current) => ({ ...current, [field]: value }));
  };
  const updateServiceType = (value: string) => updateField("serviceType", value || null);

  const {
    createEngineerMutation,
    deleteEngineerMutation,
    deleteHistoryMutation,
    deletePeriodHistoryMutation,
    savePeriodHistoryMutation,
    updateEngineerMutation,
  } = useWorkOverlapContractDetailMutations({
    canCreate,
    canDelete,
    canUpdate,
    contractNo,
    onEngineerDeleted: () => {
      setDeleteTarget(null);
      setRowSelectionModel({ ids: new Set(), type: "include" });
    },
    onEngineerSaved: (row) => {
      setNewRows((current) => current.filter((item) => item.tempRowId !== row.tempRowId));
    },
    onEngineerUpdated: () => {
      setChangeDraft(null);
    },
    onHistoryDeleted: () => {
      setHistoryDeleteTarget(null);
      setHistorySelectionModel({ ids: new Set(), type: "include" });
    },
    onPeriodHistoryDeleted: () => {
      setPeriodHistoryDeleteTarget(null);
      setPeriodHistorySelectionModel({ ids: new Set(), type: "include" });
    },
  });

  const { isPending: suspensionSaving, mutate: savePeriodHistory } = savePeriodHistoryMutation;
  const cancelSuspensionEdit = useCallback(() => {
    if (!suspensionSaving) setSuspensionDraft(null);
  }, [suspensionSaving]);

  const saveSuspension = useCallback(() => {
    if (!suspensionDraft?.stopStartDate || suspensionSaving) return;
    const { id, stopStartDate, stopEndDate, restartDate } = suspensionDraft;
    savePeriodHistory({
      id: id === newSuspensionRowId ? undefined : id,
      input: { stopStartDate, stopEndDate: stopEndDate || null, restartDate: restartDate || null },
    }, {
      onSuccess: () => setSuspensionDraft(null),
      onError: (error) => showError(error instanceof Error ? error.message : "기간정보 변경이력을 저장하지 못했습니다."),
    });
  }, [savePeriodHistory, showError, suspensionDraft, suspensionSaving]);

  const editSuspension = (row: WorkOverlapSuspension, field: SuspensionDateField = "stopStartDate") => {
    if (!canUpdate || !contractNo || suspensionDraft || suspensionSaving || deletePeriodHistoryMutation.isPending) {
      return;
    }
    const stopStartDate = formatDateInputValue(row.stopStartDate);
    const stopEndDate = formatDateInputValue(row.stopEndDate);
    setSuspensionDraft({
      id: row.id,
      focusField: stopStartDate ? field : "stopStartDate",
      stopStartDate,
      stopEndDate,
      restartDate: formatDateInputValue(row.restartDate),
    });
  };

  const periodHistoryColumns = useMemo<GridColDef<WorkOverlapSuspension>[]>(() => [
    {
      field: "rowNo", headerName: "행번호", type: "number", width: 75, align: "center", headerAlign: "center",
    },
    ...suspensionDateColumns.map(([field, label]): GridColDef<WorkOverlapSuspension> => ({
      field, headerName: label, flex: 1, minWidth: 133,
      valueGetter: (_value, row) => formatDisplayDate(row[field]),
      renderCell: ({ row, value }) => suspensionDraft?.id === row.id ? (
        <DateInput
          autoFocus={suspensionDraft.focusField === field}
          disabled={suspensionSaving || (field !== "stopStartDate" && !suspensionDraft.stopStartDate)}
          inGrid
          label={label}
          showLabel={false}
          sx={periodHistoryDateInputSx}
          value={suspensionDraft[field]}
          onChange={(date) => setSuspensionDraft((current) => current ? { ...current, [field]: date } : current)}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Escape") {
              event.preventDefault();
              cancelSuspensionEdit();
            }
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              if (!event.repeat) saveSuspension();
            }
          }}
        />
      ) : value,
    })),
  ], [cancelSuspensionEdit, saveSuspension, suspensionDraft, suspensionSaving]);

  const handleAddEngineer = () => {
    if (!contractNo) {
      return;
    }
    const id = tempId();
    const newRow: WorkOverlapContractEngineerRecord = {
      id: null,
      sequenceNo: null,
      birthDate: "",
      engineerId: "",
      field: "",
      isNew: true,
      name: "",
      participationDate:
        normalizeDateValue(draft.constructionStartDate) ?? getTodayYmdValue(),
      participationEndDate: normalizeDateValue(draft.constructionCompleteDate),
      participationType: "",
      pqTargetYn: false,
      remark: "",
      tempRowId: id,
    };
    setNewRows((current) => [newRow, ...current]);
    setRowSelectionModel({ ids: new Set([id]), type: "include" });
    setRowModesModel((current) => ({
      ...current,
      [id]: { mode: GridRowModes.Edit, fieldToFocus: "engineerId" },
    }));
  };

  const handleNewEngineerRowEditCancel = (
    row: WorkOverlapContractEngineerRecord,
  ) => {
    const rowId = row.tempRowId ?? toText(row.engineerId);
    setRowModesModel((current) => {
      const next = { ...current };
      delete next[rowId];
      return next;
    });
    setNewRows((current) =>
      current.filter((newRow) => newRow.tempRowId !== row.tempRowId),
    );
    setRowSelectionModel({ ids: new Set(), type: "include" });
  };

  const processEngineerRowUpdate = async (
    updatedRow: WorkOverlapContractEngineerRecord,
    originalRow: WorkOverlapContractEngineerRecord,
  ) => {
    if (updatedRow.isNew) {
      return createEngineerMutation.mutateAsync({
        requestBody: toEngineerRequest({ ...updatedRow, field: formatFieldLabel(updatedRow.field) }),
        row: updatedRow,
      });
    }
    const requestBody = toInlineEngineerUpdate(updatedRow, originalRow, formatFieldLabel);
    if (!requestBody) {
      return originalRow;
    }
    return updateEngineerMutation.mutateAsync({ id: originalRow.id, requestBody });
  };

  const engineerEditing = Object.values(rowModesModel).some(({ mode }) => mode === GridRowModes.Edit);
  const engineerUpdateDisabled =
    saveDisabled || !canUpdate || !contractNo || !selectedEngineer ||
    selectedEngineer.isNew || engineerEditing || updateEngineerMutation.isPending;

  const handleEditEngineer = () => {
    if (engineerUpdateDisabled || !selectedEngineer?.engineerId) return;
    const rowId = engineerRowId(selectedEngineer);
    setRowModesModel((current) => ({
      ...current,
      [rowId]: { mode: GridRowModes.Edit, fieldToFocus: "field" },
    }));
  };

  const handleEngineerSelect = useCallback(
    (
      rowId: GridRowId,
      engineer: WorkOverlapContractEngineerCandidate | null,
    ) => {
      setNewRows((current) =>
        current.map((row) =>
          row.tempRowId === rowId
            ? {
                ...row,
                birthDate: engineer?.birthDate ?? "",
                engineerId: engineer?.engineerId ?? "",
                field: engineer?.field ?? "",
                name: engineer?.name ?? "",
              }
            : row,
        ),
      );
    },
    [],
  );

  const handleDeleteHistoryClick = () => {
    if (!selectedHistory) {
      return;
    }
    setHistoryDeleteTarget(selectedHistory);
  };

  const openChangeDialog = (targetEngineer = selectedEngineer) => {
    if (targetEngineer?.id == null) {
      return;
    }
    const beforeEngineer = {
      birthDate: targetEngineer.birthDate,
      engineerId: toText(targetEngineer.engineerId),
      field: targetEngineer.field,
      name: targetEngineer.name,
    };
    const fieldLabel = formatFieldLabel(targetEngineer.field);
    setEngineerKeyword("");
    setChangeDraft({
      id: targetEngineer.id,
      sequenceNo: targetEngineer.sequenceNo,
      afterEngineer: null,
      beforeEngineer,
      beforeField: fieldLabel,
      beforeParticipationType: toText(targetEngineer.participationType),
      beforePqTargetYn: Boolean(targetEngineer.pqTargetYn),
      beforeRemark: toText(targetEngineer.remark),
      field: fieldLabel,
      historyParticipationStartDate: formatDisplayDate(targetEngineer.participationDate),
      historyParticipationEndDate: formatDisplayDate(targetEngineer.participationEndDate),
      participationDate: todayLocalDate(),
      participationEndDate: formatDateInputValue(draft.constructionCompleteDate)
        || formatDisplayDate(targetEngineer.participationEndDate),
      participationType: toText(targetEngineer.participationType),
      pqTargetYn: Boolean(targetEngineer.pqTargetYn),
    });
  };

  const submitChangeDialog = (values: EngineerChangeFormValues) => {
    if (
      updateEngineerMutation.isPending ||
      !changeDraft?.beforeEngineer ||
      !changeDraft.afterEngineer
    ) {
      return;
    }
    const engineerChanged = changeDraft.beforeEngineer.engineerId !== changeDraft.afterEngineer.engineerId;
    const changeContent = values.changeContent.trim();
    if (engineerChanged && !changeContent) {
      return;
    }
    const participationDates = [changeDraft.participationDate, changeDraft.participationEndDate];
    if (engineerChanged) {
      participationDates.push(changeDraft.historyParticipationStartDate, changeDraft.historyParticipationEndDate);
    }
    if (participationDates.some((date) => parseDateInput(date, "date") === null)) {
      showError("참여시작일과 참여종료일에 유효한 날짜를 입력해 주세요.");
      return;
    }
    updateEngineerMutation.mutate({
      id: changeDraft.id,
      requestBody: {
        sequenceNo: changeDraft.sequenceNo,
        afterEngineerId: changeDraft.afterEngineer.engineerId,
        beforeEngineerId: changeDraft.beforeEngineer.engineerId,
        changeContent,
        historyField: engineerChanged ? formatFieldLabel(changeDraft.beforeField) || null : null,
        historyParticipationType: engineerChanged ? changeDraft.beforeParticipationType || null : null,
        historyParticipationStartDate: engineerChanged
          ? toCompactDate(changeDraft.historyParticipationStartDate) || null
          : null,
        historyParticipationEndDate: engineerChanged
          ? toCompactDate(changeDraft.historyParticipationEndDate) || null
          : null,
        field: formatFieldLabel(values.field) || null,
        participationDate: normalizeDateValue(changeDraft.participationDate),
        participationEndDate: normalizeDateValue(changeDraft.participationEndDate),
        participationType: values.participationType || null,
        pqTargetYn: Boolean(changeDraft.pqTargetYn),
        remark: values.remark || null,
      },
    }, {
      onError: (error) => showError(error instanceof Error ? error.message : "참여기술인을 수정하지 못했습니다."),
    });
  };

  const engineerColumns = useMemo<
    GridColDef<WorkOverlapContractEngineerRecord>[]
  >(
    () => [
      {
        field: "sequenceNo",
        headerName: "차수",
        align: "center",
        headerAlign: "center",
        width: 50,
        editable: true,
        type: "number",
        preProcessEditCellProps: (params) => ({
          ...params.props,
          error: params.props.value != null && params.props.value !== "" &&
            (!Number.isInteger(Number(params.props.value)) || Number(params.props.value) < 1),
        }),
      },
      {
        field: "engineerId",
        headerName: "이름",
        align: "center",
        editable: true,
        headerAlign: "center",
        minWidth: 96,
        valueGetter: (_value, row) =>
          toText(row.name) || toText(row.engineerId),
        renderCell: (params) =>
          toText(params.row.name) || toText(params.row.engineerId),
        renderEditCell: (params) => (
          <EngineerAutocompleteEditCell
            loading={engineerCandidatesQuery.isFetching}
            onSearch={setEngineerKeyword}
            onSelect={handleEngineerSelect}
            options={engineerCandidates}
            params={params}
          />
        ),
      },
      {
        field: "retired",
        headerName: "재직여부",
        align: "center",
        headerAlign: "center",
        width: 84,
        valueGetter: (_value, row) => row.retired == null ? "" : row.retired ? "퇴사" : "재직",
        renderCell: ({ row, value }) => row.retired == null ? null : (
          <Chip
            color={row.retired ? "default" : "success"}
            label={value}
            size="small"
            variant={row.retired ? "outlined" : "filled"}
          />
        ),
      },
      {
        field: "birthDate",
        headerName: "생년월일",
        align: "center",
        headerAlign: "center",
        width: 104,
        valueGetter: (_value, row) => formatDisplayDate(row.birthDate),
      },
      {
        field: "participationDate",
        headerName: "참여시작일",
        align: "center",
        editable: true,
        renderEditCell: (params) => <YmdEditCell {...params} />,
        headerAlign: "center",
        width: 115,
        valueGetter: (_value, row) => formatDisplayDate(row.participationDate),
      },
      {
        field: "participationEndDate",
        headerName: "참여종료일",
        align: "center",
        editable: true,
        renderEditCell: (params) => <YmdEditCell {...params} />,
        headerAlign: "center",
        width: 115,
        valueGetter: (_value, row) => formatDisplayDate(row.participationEndDate),
      },
      {
        field: "field",
        headerName: "분야",
        align: "center",
        editable: true,
        flex: 0.8,
        headerAlign: "center",
        minWidth: 120,
        valueGetter: (_value, row) => formatFieldLabel(row.field),
        renderCell: (params) => formatFieldLabel(params.row.field),
        renderEditCell: (params) => params.row.isNew
          ? <FieldAutocompleteEditCell options={fieldOptions} params={params} />
          : <GridEditInputCell {...params} />,
      },
      {
        field: "participationType",
        headerName: "참여구분",
        align: "center",
        editable: true,
        headerAlign: "center",
        width: 112,
      },
      {
        field: "pqTargetYn",
        headerName: "PQ대상자",
        editable: true,
        width: 92,
        align: "center",
        headerAlign: "center",
        renderCell: (params) => (
          <Box
            sx={{
              alignItems: "center",
              display: "flex",
              height: "100%",
              justifyContent: "center",
            }}
          >
            <Checkbox
              checked={Boolean(params.value)}
              disabled
              size="small"
              sx={{ p: 0 }}
            />
          </Box>
        ),
        renderEditCell: (params) => <CheckboxEditCell {...params} />,
      },
      {
        field: "remark",
        headerName: "비고",
        editable: true,
        flex: 1.6,
        minWidth: 180,
      },
    ],
    [
      engineerCandidates,
      engineerCandidatesQuery.isFetching,
      fieldOptions,
      formatFieldLabel,
      handleEngineerSelect,
    ],
  );

  const changeEngineerOptions = useMemo(() => {
    const optionMap = new Map(
      engineerCandidates.map((engineer) => [engineer.engineerId, engineer]),
    );
    [changeDraft?.beforeEngineer, changeDraft?.afterEngineer].forEach(
      (engineer) => {
        if (engineer?.engineerId) {
          optionMap.set(engineer.engineerId, engineer);
        }
      },
    );
    return [...optionMap.values()];
  }, [
    changeDraft?.afterEngineer,
    changeDraft?.beforeEngineer,
    engineerCandidates,
  ]);
  const changeSubmitDisabled =
    !canUpdate ||
    !changeDraft?.beforeEngineer ||
    !changeDraft.afterEngineer;

  const evidenceContent = (
    <Section dense title="준공 관리">
      <Stack spacing={0.25} sx={{ minWidth: 0, "& .MuiFormControlLabel-root": { m: 0, minHeight: 32 } }}>
        <FormControlLabel
          control={
            <Switch
              checked={draft.performanceCertification}
              onChange={(_event, checked) => updateField("performanceCertification", checked)}
              size="small"
            />
          }
          label="실적증명"
        />
        <FormControlLabel
          control={
            <Switch
              checked={draft.participateListDocument}
              onChange={(_event, checked) => updateField("participateListDocument", checked)}
              size="small"
            />
          }
          label="참여명단 문서"
        />
        <FormControlLabel
          control={
            <Switch
              checked={draft.cemsConfirm}
              onChange={(_event, checked) => updateField("cemsConfirm", checked)}
              size="small"
            />
          }
          label="CEMS 승인"
        />
      </Stack>
    </Section>
  );

  const attachmentContent = (
    <Box
                    sx={{
                      display: "grid",
                      gap: 1.25,
                      gridTemplateColumns: {
                        xs: "1fr",
                        md: "repeat(2, minmax(0, 1fr))",
                      },
                      minWidth: 0,
                      "& > .MuiBox-root > .MuiStack-root > .MuiBox-root:last-of-type":
                        { maxHeight: 132, overflowY: "auto" },
                    }}
                  >
                    <FileActionCard
                      attachmentTarget={
                        contractNo
                          ? {
                              attachmentType:
                                WORK_OVERLAP_CONTRACT_EVIDENCE_ATTACHMENT_TYPE,
                              ownerId: contractNo,
                              ownerType:
                                WORK_OVERLAP_CONTRACT_ATTACHMENT_OWNER_TYPE,
                            }
                          : undefined
                      }
                      deleteDisabled={false}
                      description={
                        contractNo
                          ? "업무중복도 계약서 파일을 관리합니다."
                          : "계약 저장 후 계약서를 업로드할 수 있습니다."
                      }
                      multiple
                      showFileOrder
                      showPdfPrintButton
                      title="계약서"
                      uploadDisabled={!contractNo}
                      uploadLabel="파일 업로드"
                    />
                    <FileActionCard
                      attachmentTarget={
                        contractNo
                          ? {
                              attachmentType:
                                WORK_OVERLAP_CONTRACT_PARTICIPANT_LIST_ATTACHMENT_TYPE,
                              ownerId: contractNo,
                              ownerType:
                                WORK_OVERLAP_CONTRACT_ATTACHMENT_OWNER_TYPE,
                            }
                          : undefined
                      }
                      deleteDisabled={false}
                      description={
                        contractNo
                          ? "업무중복도 계약 참여자 명단 파일을 관리합니다."
                          : "계약 저장 후 참여자 명단을 업로드할 수 있습니다."
                      }
                      multiple
                      showFileOrder
                      showPdfPrintButton
                      title="참여자 명단"
                      uploadDisabled={!contractNo}
                      uploadLabel="파일 업로드"
                    />
    </Box>
  );


  return (
    <Dialog
      fullWidth
      maxWidth={false}
      onClose={(_event, reason) => {
        if (reason === "escapeKeyDown" && suspensionDraft) {
          cancelSuspensionEdit();
          return;
        }
        onClose();
      }}
      open={open}
      slotProps={{
        paper: {
          sx: {
            display: "flex",
            flexDirection: "column",
            height: "calc(100vh - 24px)",
            maxHeight: "calc(100vh - 24px)",
            width: "calc(100vw - 24px)",
            maxWidth: "none",
          },
        },
      }}
    >
      <DialogTitle
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1,
          flexShrink: 0,
        }}
      >
        <Typography component="div" sx={{ fontWeight: 800 }} variant="h6">
          업무중복도 계약상세
        </Typography>
        {canRead && originalRecord?.contractNo && (
          <WorkOverlapContractStatusChip
            contract={originalRecord}
            referenceDate={today}
            latestSuspension={latestSuspension}
          />
        )}
      </DialogTitle>

      <DialogContent
        dividers
        sx={{ flex: 1, minHeight: 0, overflowY: "auto", p: 2 }}
      >
        {!canRead ? (
          <Alert severity="warning">
            업무중복도 계약 상세를 조회할 권한이 없습니다.
          </Alert>
        ) : (
          <Stack spacing={2.25} sx={{ minHeight: 0 }}>
            <DetailRow
              alignItems="start"
              left={
                <Section title="기본 정보">
                  <Box sx={{ display: "grid", gap: 1.25 }}>
                    <Box
                      sx={{
                        display: "grid",
                        columnGap: 0.75,
                        rowGap: 1.25,
                        gridTemplateColumns: {
                          xs: "1fr",
                          md: "130px minmax(0, 1fr) 170px",
                        },
                      }}
                    >
                      <TextField
                        disabled
                        label="계약번호"
                        size="small"
                        sx={standardFieldSx}
                        value={draft.contractNo}
                      />
                      <TextField
                        label="용역명"
                        onChange={(event) =>
                          updateField("serviceName", event.target.value)
                        }
                        required
                        size="small"
                        sx={standardFieldSx}
                        value={draft.serviceName}
                      />
                      <Box
                        sx={{
                          alignItems: "flex-start",
                          display: "flex",
                          flexDirection: "column",
                          minHeight: 40,
                        }}
                      >
                        <FormControlLabel
                          control={
                            <Switch
                              checked={draft.publicContractYn}
                              onChange={(_event, checked) =>
                                updateField("publicContractYn", checked)
                              }
                              size="small"
                            />
                          }
                          label="공개 계약 여부"
                          sx={{ m: 0, width: "100%" }}
                        />
                        <FormControlLabel
                          control={
                            <Switch
                              checked={draft.cemsRegistered}
                              disabled={saveDisabled || saving}
                              onChange={(_event, checked) => updateField("cemsRegistered", checked)}
                              size="small"
                            />
                          }
                          label="CEMS 등록 여부"
                          sx={{ m: 0, width: "100%", "& .MuiFormControlLabel-label": { whiteSpace: "nowrap" } }}
                        />
                      </Box>
                    </Box>
                    <Box
                      sx={{
                        display: "grid",
                        gap: 1.25,
                        gridTemplateColumns: {
                          xs: "1fr",
                          md: "repeat(3, minmax(0, 1fr))",
                        },
                      }}
                    >
                      <AutoCompleteField
                        freeSolo
                        inputValue={toText(draft.serviceType)}
                        label="업역구분"
                        onChange={updateServiceType}
                        onInputValueChange={updateServiceType}
                        options={workOverlapServiceTypeOptions}
                        sx={standardFieldSx}
                        value={toText(draft.serviceType)}
                      />
                      <TextField
                        label="발주처"
                        onChange={(event) =>
                          updateField("clientName", event.target.value || null)
                        }
                        size="small"
                        sx={standardFieldSx}
                        value={toText(draft.clientName)}
                      />
                      <AutoCompleteField
                        enabled={open && canRead}
                        label="주관부서"
                        onChange={(value) => updateField("supervisingDepartmentCode", value || null)}
                        source={{ type: "department" }}
                        sx={standardFieldSx}
                        value={draft.supervisingDepartmentCode ?? ""}
                      />
                      <TextField
                        inputMode="numeric"
                        label="계약금액"
                        onChange={(event) =>
                          updateField(
                            "contractAmount",
                            normalizeNumberInputValue(event.target.value),
                          )
                        }
                        size="small"
                        sx={standardFieldSx}
                        type="text"
                        value={
                          draft.contractAmount === null ||
                          draft.contractAmount === undefined
                            ? ""
                            : formatNumberText(draft.contractAmount)
                        }
                      />
                      <TextField
                        inputMode="numeric"
                        label="지분금액"
                        onChange={(event) =>
                          updateField(
                            "shareAmount",
                            normalizeNumberInputValue(event.target.value),
                          )
                        }
                        size="small"
                        sx={standardFieldSx}
                        type="text"
                        value={
                          draft.shareAmount === null ||
                          draft.shareAmount === undefined
                            ? ""
                            : formatNumberText(draft.shareAmount)
                        }
                      />
                      <TextField
                        label="공동도급비율"
                        onChange={(event) =>
                          updateField("jointContractRatio", event.target.value || null)
                        }
                        size="small"
                        sx={standardFieldSx}
                        value={toText(draft.jointContractRatio)}
                      />

                    </Box>
                  </Box>
                </Section>
              }
              right={attachmentContent}
            />

            <DetailRow
              left={
                <Box
                  sx={{
                    display: "grid",
                    gap: 2.25,
                    gridTemplateColumns: {
                      xs: "1fr",
                      sm: "minmax(0, 2.9fr) minmax(150px, 1fr)",
                    },
                    gridTemplateRows: { sm: "auto minmax(108px, 1fr)" },
                    height: "100%",
                    minWidth: 0,
                  }}
                >
                  <Box sx={{ display: "grid", minWidth: 0 }}>
                  <Section title="기간 정보">
                    <Box
                      sx={{
                        alignContent: "start",
                        containerType: "inline-size",
                        display: "grid",
                        minHeight: 0,
                        minWidth: 0,
                      }}
                    >
                      <Box
                        sx={{
                          alignContent: "start",
                          display: "grid",
                          columnGap: 1,
                          rowGap: 0.75,
                          gridAutoRows: "max-content",
                          gridTemplateColumns: "minmax(0, 1fr)",
                          "@container (min-width: 270px)": {
                            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                          },
                          "@container (min-width: 460px)": {
                            gridTemplateColumns: `repeat(3, minmax(0, 168px)) ${remainingDaysFieldWidth}px`,
                          },
                        }}
                      >
                        <DateInput fullWidth={false}
                          label="용역 시작일"
                          onChange={(value) =>
                            updateField(
                              "constructionStartDate",
                              value || null,
                            )
                          }
                          size="small"
                          sx={standardFieldSx}
                          value={formatDateInputValue(
                            draft.constructionStartDate,
                          )}
                        />
                        <DateInput fullWidth={false}
                          label="용역 종료일"
                          onChange={(value) =>
                            updateField(
                              "constructionCompleteDate",
                              value || null,
                            )
                          }
                          size="small"
                          sx={standardFieldSx}
                          value={formatDateInputValue(
                            draft.constructionCompleteDate,
                          )}
                        />
                        <DateInput fullWidth={false}
                          label="관리용역 준공일"
                          onChange={(value) =>
                            updateField(
                              "managementServiceCompleteDate",
                              value || null,
                            )
                          }
                          size="small"
                          sx={standardFieldSx}
                          value={formatDateInputValue(
                            draft.managementServiceCompleteDate,
                          )}
                        />
                        <TextField
                          label="잔여일"
                          size="small"
                          slotProps={{ input: { readOnly: true } }}
                          sx={{ ...standardFieldSx, width: remainingDaysFieldWidth, maxWidth: "100%" }}
                          value={remainDate == null ? "-" : `${remainDate}일`}
                          error={remainingDaysQuery.isError}
                          helperText={remainingDaysQuery.error?.message}
                        />
                      </Box>
                    </Box>
                  </Section>
                  </Box>

                  <Box sx={{ display: "grid", minWidth: 0 }}>
                    {evidenceContent}
                  </Box>
                  <Box
                    sx={{
                      display: "grid",
                      gridColumn: "1 / -1",
                      minHeight: 0,
                      minWidth: 0,
                    }}
                  >
                    <Section dense title="기타">
                      <TextField
                        fullWidth
                        label="비고"
                        multiline
                        onChange={(event) =>
                          updateField("remark", event.target.value || null)
                        }
                        size="small"
                        slotProps={{ input: { inputComponent: "textarea" } }}
                        sx={{
                          ...standardFieldSx,
                          minHeight: 60,
                          "& .MuiInputBase-root": { minHeight: 60, height: "100%" },
                          "& .MuiInputBase-inputMultiline": {
                            boxSizing: "border-box",
                            height: "100%",
                            overflowY: "auto",
                            resize: "none",
                          },
                        }}
                        value={toText(draft.remark)}
                      />
                    </Section>
                  </Box>
                </Box>
              }
              right={
                  <Section
                    dense
                    title="기간 정보 변경 이력"
                    action={
                      suspensionDraft ? (
                        <Stack direction="row" spacing={1}>
                          <Button size="small" disabled={suspensionSaving} onClick={cancelSuspensionEdit}>취소</Button>
                          <Button size="small" variant="contained" startIcon={<SaveOutlinedIcon />}
                            disabled={suspensionSaving || !suspensionDraft.stopStartDate}
                            onClick={saveSuspension}>
                            저장
                          </Button>
                        </Stack>
                      ) : (
                      <Stack direction="row" spacing={1}>
                        <Button disabled={!canCreate || !contractNo || deletePeriodHistoryMutation.isPending} onClick={() => {
                          periodHistoryGridApi.current?.setSortModel([]);
                          periodHistoryGridApi.current?.setPage(0);
                          setSuspensionDraft({ id: newSuspensionRowId, focusField: "stopStartDate", ...emptySuspension });
                        }}
                          size="small" startIcon={<AddOutlinedIcon />} variant="outlined">
                          추가
                        </Button>
                        <Button
                          disabled={!canUpdate || !selectedPeriodHistory || deletePeriodHistoryMutation.isPending}
                          onClick={() => selectedPeriodHistory && editSuspension(selectedPeriodHistory)}
                          size="small" startIcon={<EditOutlinedIcon />} variant="outlined"
                        >
                          수정
                        </Button>
                        <Button
                          color="error"
                          disabled={!canDelete || !contractNo || !selectedPeriodHistory || deletePeriodHistoryMutation.isPending}
                          title="기간 정보 변경 이력 삭제"
                          onClick={() => setPeriodHistoryDeleteTarget(selectedPeriodHistory)}
                          size="small"
                          startIcon={<DeleteOutlineOutlinedIcon />}
                          variant="outlined"
                        >
                          삭제
                        </Button>
                      </Stack>
                      )
                    }
                  >
                    <Box
                      sx={{
                        border: "1px solid",
                        borderColor: "divider",
                        borderRadius: 1,
                        display: "flex",
                        flexDirection: "column",
                        minWidth: 0,
                        minHeight: periodHistoryGridMinHeight,
                        overflow: "hidden",
                      }}
                    >
                      <EnterpriseDataGrid<WorkOverlapSuspension>
                        apiRef={periodHistoryGridApi}
                        columns={periodHistoryColumns}
                        getRowId={(row) => row.id}
                        checkboxSelection={!suspensionDraft}
                        disableRowSelectionExcludeModel
                        hideFooterSelectedRowCount
                        loading={
                          periodHistoriesQuery.isLoading ||
                          periodHistoriesQuery.isFetching
                        }
                        onCellDoubleClick={({ field, row }) => {
                          const dateColumn = suspensionDateColumns.find(([dateField]) => dateField === field);
                          if (dateColumn) editSuspension(row, dateColumn[0]);
                        }}
                        onRowClick={(
                          params: GridRowParams<WorkOverlapSuspension>,
                        ) => {
                          setPeriodHistorySelectionModel({
                            ids: new Set([params.row.id]),
                            type: "include",
                          });
                        }}
                        onRowSelectionModelChange={setPeriodHistorySelectionModel}
                        readOnly
                        rowHeight={30}
                        rowSelectionModel={periodHistorySelectionModel}
                        rows={visiblePeriodHistoryRows}
                        showPageNumbers
                        showToolbar={false}
                        wrapperMinHeight={{ xs: periodHistoryGridMinHeight, md: "100%" }}
                        sx={{
                          border: 0,
                          flex: 1,
                          maxWidth: "100%",
                          width: "100%",
                          "& .MuiDataGrid-footerContainer": {
                            minHeight: 32,
                            py: 0.25,
                          },
                          "& .MuiDataGrid-columnHeaders": {
                            bgcolor: "rgba(15, 23, 42, 0.02)",
                          },
                        }}
                      />
                    </Box>
                  </Section>
              }
            />

            <DetailRow
              left={
                <Section title="담당자 정보">
                  <Box sx={{ containerType: "inline-size", display: "grid", minWidth: 0 }}>
                    <Box
                      sx={{
                        display: "grid",
                        gap: 2,
                        gridTemplateColumns: "minmax(0, 1fr)",
                        "@container (min-width: 808px)": {
                          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                        },
                      }}
                    >
                      {([
                        { group: "COMPANY", title: "메인회사" },
                        { group: "JOINT_CONTRACTOR", title: "공동 도급사" },
                      ] as const).map(({ group, title }) => (
                        <WorkOverlapContractContactsGrid
                          canAdd={canManageNotes && canCreate}
                          canEdit={canManageNotes && canUpdate}
                          contractNo={contractNo}
                          deleteEnabled={canManageNotes}
                          enabled={notesEnabled}
                          group={group}
                          key={`${contractNo}:${group}`}
                          title={title}
                        />
                      ))}
                    </Box>
                  </Box>
                </Section>
              }
              right={
                <WorkOverlapContractTeamCommentsGrid
                  canAdd={canManageNotes && canCreate}
                  canDelete={canManageNotes && canDelete}
                  canEdit={canManageNotes && canUpdate}
                  contractNo={contractNo}
                  enabled={notesEnabled}
                  key={contractNo}
                />
              }
            />

            <DetailRow
              expandRight={historyExpanded}
              left={
                <Section
                  title="참여 기술인"
                  action={
                    <Stack
                      direction="row"
                      spacing={0.75}
                      sx={{ alignItems: "center", minWidth: 0, overflowX: "auto", "& .MuiButton-root": { flexShrink: 0, whiteSpace: "nowrap" } }}
                    >
                      <FormControlLabel
                        control={<Checkbox
                          checked={sequenceInputEnabled}
                          disabled={loadingInitialEngineers}
                          onChange={(_event, checked) => setSequenceInputOverride(checked)}
                          size="small"
                          sx={{ p: 0.5 }}
                        />}
                        label="차수 입력"
                        sx={{ m: 0, whiteSpace: "nowrap" }}
                      />
                      <Tooltip arrow title="계약 기본정보를 먼저 저장해 주세요. 행을 선택해 수정하거나 편집할 셀을 더블클릭하세요. Enter로 저장을 확인하고 Esc로 취소합니다.">
                        <IconButton aria-label="참여 기술인 관리 안내" size="small" sx={{ color: "text.secondary", flexShrink: 0 }}>
                          <HelpOutlineOutlinedIcon fontSize="inherit" />
                        </IconButton>
                      </Tooltip>
                      <Button
                        disabled={
                          saveDisabled ||
                          !canCreate ||
                          !contractNo ||
                          createEngineerMutation.isPending
                        }
                        onClick={handleAddEngineer}
                        size="small"
                        startIcon={<AddOutlinedIcon />}
                        sx={{ minWidth: 72 }}
                        variant="outlined"
                      >
                        신규
                      </Button>
                      <Button
                        disabled={engineerUpdateDisabled}
                        onClick={handleEditEngineer}
                        size="small"
                        startIcon={<EditOutlinedIcon />}
                        variant="outlined"
                      >
                        수정
                      </Button>
                      <Button
                        disabled={engineerUpdateDisabled}
                        onClick={() => openChangeDialog()}
                        size="small"
                        startIcon={<SwapHorizOutlinedIcon />}
                        variant="outlined"
                      >
                        기술인 변경
                      </Button>
                      <Button
                        color="error"
                        disabled={
                          saveDisabled ||
                          !canDelete ||
                          !contractNo ||
                          !selectedEngineer ||
                          Boolean(selectedEngineer.isNew) ||
                          deleteEngineerMutation.isPending
                        }
                        onClick={() =>
                          selectedEngineer &&
                          setDeleteTarget(selectedEngineer)
                        }
                        size="small"
                        startIcon={<DeleteOutlineOutlinedIcon />}
                        sx={{ minWidth: 72 }}
                        variant="outlined"
                      >
                        삭제
                      </Button>
                    </Stack>
                  }
                >
                  <Stack spacing={1.5} sx={{ minWidth: 0 }}>
                    {engineersQuery.isError && !engineersQuery.data && (
                      <Alert severity="error">참여 기술인을 불러오지 못했습니다.</Alert>
                    )}
                    <Box
                      sx={{
                        border: "1px solid",
                        borderColor: "divider",
                        borderRadius: 1,
                        display: "flex",
                        flexDirection: "column",
                        minWidth: 0,
                        minHeight: 0,
                        overflow: "hidden",
                      }}
                    >
                      <EnterpriseDataGrid<WorkOverlapContractEngineerRecord>
                        columns={engineerColumns}
                        columnVisibilityModel={{ sequenceNo: sequenceInputEnabled }}
                        editMode="row"
                        getRowId={engineerRowId}
                        hideFooterSelectedRowCount
                        confirmProcessRowUpdate={(updatedRow, originalRow) => {
                          if (updatedRow.isNew || !toInlineEngineerUpdate(updatedRow, originalRow, formatFieldLabel)) {
                            return null;
                          }
                          return {
                            confirmLabel: "저장",
                            message: "참여 기술인 정보를 수정하시겠습니까?",
                            targetLabel: toText(originalRow.name) || toText(originalRow.engineerId),
                            title: "참여 기술인 수정",
                          };
                        }}
                        isCellEditable={(params) =>
                          !saveDisabled &&
                          Boolean(contractNo) &&
                          (params.row.isNew
                            ? canCreate && (params.field !== "sequenceNo" || sequenceInputEnabled)
                            : canUpdate && !updateEngineerMutation.isPending && params.field !== "engineerId" && (params.field !== "sequenceNo" || sequenceInputEnabled))
                        }
                        loading={
                          engineersQuery.isLoading ||
                          engineersQuery.isFetching ||
                          createEngineerMutation.isPending ||
                          updateEngineerMutation.isPending ||
                          deleteEngineerMutation.isPending
                        }
                        onProcessRowUpdateError={(error) => {
                          showError(
                            error instanceof Error
                              ? error.message
                              : "참여기술인을 저장하지 못했습니다.",
                          );
                        }}
                        onNewRowEditCancel={handleNewEngineerRowEditCancel}
                        onRowClick={(
                          params: GridRowParams<WorkOverlapContractEngineerRecord>,
                        ) => {
                          const rowId = engineerRowId(params.row);
                          setRowSelectionModel({
                            ids: new Set(rowId ? [rowId] : []),
                            type: "include",
                          });
                        }}
                        onRowModesModelChange={setRowModesModel}
                        onRowSelectionModelChange={setRowSelectionModel}
                        processRowUpdate={processEngineerRowUpdate}
                        rowHeight={30}
                        rowModesModel={rowModesModel}
                        rowSelectionModel={rowSelectionModel}
                        rows={engineerRows}
                        showPageNumbers
                        showToolbar={false}
                        viewportHeight={engineerGridHeight}
                        sx={{
                          border: 0,
                          flex: 1,
                          height: "100%",
                          maxWidth: "100%",
                          minHeight: 0,
                          width: "100%",
                          "& .MuiDataGrid-cell--editing[data-field='engineerId']": {
                            overflow: "visible",
                            position: "relative",
                            zIndex: 2,
                          },
                          "& .MuiDataGrid-cell--editing[data-field='sequenceNo'] input[type='number']": {
                            MozAppearance: "textfield",
                          },
                          "& .MuiDataGrid-cell--editing[data-field='sequenceNo'] input::-webkit-inner-spin-button, & .MuiDataGrid-cell--editing[data-field='sequenceNo'] input::-webkit-outer-spin-button": {
                            WebkitAppearance: "none",
                            margin: 0,
                          },
                          "& .MuiDataGrid-columnHeaders": {
                            bgcolor: "rgba(15, 23, 42, 0.02)",
                          },
                        }}
                      />
                    </Box>
                  </Stack>
                </Section>
              }
              right={
                <Section
                  title="기술인 변경 이력"
                  action={
                    <Stack direction="row" spacing={0.75}>
                      <Button
                        color="error"
                        disabled={
                          !canDelete ||
                          !contractNo ||
                          !selectedHistory ||
                          deleteHistoryMutation.isPending
                        }
                        title="기술인 변경 이력 삭제"
                        onClick={handleDeleteHistoryClick}
                        size="small"
                        startIcon={<DeleteOutlineOutlinedIcon />}
                        variant="outlined"
                      >
                        삭제
                      </Button>
                      <Button
                        aria-controls={historyPanelId}
                        aria-expanded={historyExpanded}
                        onClick={() => setHistoryExpanded((expanded) => !expanded)}
                        size="small"
                        startIcon={historyExpanded ? <CloseFullscreenOutlinedIcon /> : <OpenInFullOutlinedIcon />}
                        sx={{ display: { xs: "none", md: "inline-flex" } }}
                        variant="outlined"
                      >
                        {historyExpanded ? "원래 크기" : "넓게 보기"}
                      </Button>
                    </Stack>
                  }
                >
                  <Box
                    id={historyPanelId}
                    sx={{
                      border: "1px solid",
                      borderColor: "divider",
                      borderRadius: 1,
                      display: "flex",
                      flexDirection: "column",
                      minWidth: 0,
                      overflow: "hidden",
                    }}
                  >
                    <EnterpriseDataGrid<WorkOverlapContractEngineerHistoryRecord>
                      columnGroupHeaderHeight={30}
                      columnGroupingModel={historyColumnGroups}
                      columnHeaderHeight={36}
                      columns={historyColumns}
                      getRowId={(row) => row.id}
                      checkboxSelection
                      disableRowSelectionExcludeModel
                      hideFooterSelectedRowCount
                      loading={
                        historiesQuery.isLoading || historiesQuery.isFetching
                      }
                      onRowClick={(
                        params: GridRowParams<WorkOverlapContractEngineerHistoryRecord>,
                      ) => {
                        setHistorySelectionModel({
                          ids: new Set([params.row.id]),
                          type: "include",
                        });
                      }}
                      onRowSelectionModelChange={setHistorySelectionModel}
                      readOnly
                      rowHeight={30}
                      rowSelectionModel={historySelectionModel}
                      rows={historyRows}
                      showPageNumbers
                      showToolbar={false}
                      viewportHeight={engineerGridHeight}
                      sx={{
                        border: 0,
                        flex: 1,
                        maxWidth: "100%",
                        minHeight: 0,
                        width: "100%",
                        "& .MuiDataGrid-columnHeaders": {
                          bgcolor: "rgba(15, 23, 42, 0.02)",
                        },
                        "& .engineer-history-before-header": {
                          bgcolor: "#e2e8f0",
                          "& .MuiDataGrid-columnHeaderTitle": { color: "#334155", fontWeight: 800 },
                        },
                        "& .engineer-history-after-header": {
                          bgcolor: "#dbeafe",
                          "& .MuiDataGrid-columnHeaderTitle": { color: "#1e40af", fontWeight: 800 },
                        },
                        "& .engineer-history-group-divider": {
                          borderInlineStart: "2px solid #94a3b8",
                        },
                      }}
                    />
                  </Box>
                </Section>
              }
            />
          </Stack>
        )}
      </DialogContent>

      {changeDraft ? (
        <WorkOverlapContractEngineerChangeDialog
          draft={changeDraft}
          loading={engineerCandidatesQuery.isFetching}
          onClose={() => {
            setChangeDraft(null);
          }}
          onDraftChange={setChangeDraft}
          onSearch={setEngineerKeyword}
          onSubmit={submitChangeDialog}
          options={changeEngineerOptions}
          saving={updateEngineerMutation.isPending}
          submitDisabled={changeSubmitDisabled}
        />
      ) : null}

      <ConfirmDeleteDialog
        message="선택한 참여기술인을 삭제하시겠습니까?"
        onClose={() => setDeleteTarget(null)}
        onConfirm={() =>
          deleteTarget && deleteEngineerMutation.mutate(deleteTarget)
        }
        open={Boolean(deleteTarget)}
        targetLabel={
          deleteTarget?.name ?? deleteTarget?.engineerId ?? undefined
        }
        title="참여기술인 삭제"
      />

      <ConfirmDeleteDialog
        message="선택한 변경이력을 삭제하시겠습니까?"
        onClose={() => setHistoryDeleteTarget(null)}
        onConfirm={() =>
          historyDeleteTarget &&
          deleteHistoryMutation.mutate(historyDeleteTarget)
        }
        open={Boolean(historyDeleteTarget)}
        targetLabel={
          historyDeleteTarget?.changeContent ??
          `${historyDeleteTarget?.beforeEngineerName ?? ""} → ${historyDeleteTarget?.afterEngineerName ?? ""}`.trim()
        }
        title="변경이력 삭제"
      />

      <ConfirmDeleteDialog
        message="선택한 기간정보 변경이력을 삭제하시겠습니까?"
        onClose={() => setPeriodHistoryDeleteTarget(null)}
        onConfirm={() =>
          periodHistoryDeleteTarget &&
          deletePeriodHistoryMutation.mutate(periodHistoryDeleteTarget, {
            onError: (error) => showError(error instanceof Error ? error.message : "기간정보 변경이력을 삭제하지 못했습니다."),
          })
        }
        open={Boolean(periodHistoryDeleteTarget)}
        targetLabel={periodHistoryDeleteTarget?.rowNo == null ? undefined : String(periodHistoryDeleteTarget.rowNo)}
        title="기간정보 변경이력 삭제"
      />

      <DialogActions
        sx={{
          alignItems: "center",
          justifyContent: "space-between",
          px: 2,
          py: 1.5,
        }}
      >
        <Box sx={{ display: "flex", gap: 1 }}>
          {isEdit && onDelete ? (
            <Button
              color="error"
              disabled={!canDelete || deleting || deleteDisabled}
              onClick={() => onDelete(draft)}
              variant="outlined"
            >
              삭제
            </Button>
          ) : null}
        </Box>
        <Box sx={{ display: "flex", gap: 1 }}>
          <Button
            onClick={onClose}
            startIcon={<CloseOutlinedIcon />}
            variant="outlined"
          >
            취소
          </Button>
          <Button
            disabled={
              saving ||
              saveDisabled ||
              (isEdit ? !canUpdate : !canCreate) ||
              !hasContractChanges
            }
            onClick={() => onSave({ record: draft })}
            startIcon={<SaveOutlinedIcon />}
            variant="contained"
          >
            저장
          </Button>
        </Box>
      </DialogActions>
    </Dialog>
  );
}
