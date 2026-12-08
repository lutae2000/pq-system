"use client";

import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import FormatListNumberedOutlinedIcon from "@mui/icons-material/FormatListNumberedOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import KeyboardDoubleArrowLeftOutlinedIcon from "@mui/icons-material/KeyboardDoubleArrowLeftOutlined";
import KeyboardDoubleArrowRightOutlinedIcon from "@mui/icons-material/KeyboardDoubleArrowRightOutlined";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  IconButton,
  Stack,
  MenuItem,
  Select,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { useGridApiRef, type GridColDef, type GridPaginationModel, type GridRenderEditCellParams, type GridRowParams, type GridRowSelectionModel, type GridSortModel } from "@mui/x-data-grid";
import dynamic from "next/dynamic";
import { useCallback, useMemo, useRef, useState } from "react";

import { ConfirmActionDialog } from "@/components/common/ConfirmActionDialog";
import { ConfirmDeleteDialog } from "@/components/common/ConfirmActionDialog";
import { DEFAULT_GRID_PAGE_SIZE, EnterpriseDataGrid } from "@/components/common/EnterpriseDataGrid";
import { useViewportGridHeight } from "@/components/common/useViewportGridHeight";
import { RelatedProjectHistoryConditionsPanel } from "@/components/common/RelatedProjectHistoryConditionsPanel";
import { ResizableCard } from "@/components/common/ResizableCard";
import { attachedVerticalResizeHandleSx } from "@/components/common/ResizeHandle";
import { compactFieldSx } from "@/components/common/FormControls";
import { useTabQueryEnabled } from "@/components/layout/TabActivityContext";
import { PageHeader } from "@/components/common/PageHeader";
import { readAuthSessionSnapshot } from "@/lib/auth/authSession";
import { useCurrentMenuPermission } from "@/lib/permissions/useCurrentMenuPermission";
import { useAppSnackbar } from "@/lib/providers/AppSnackbarProvider";
import { formatReferenceLabel } from "@/modules/common/reference/referenceFormat";
import { formatLocalizedNumber } from "@/modules/common/formatters";
import { useCommonCodeLevel3Options } from "@/modules/common/reference/useReferenceOptions";
import type { BidNoticeApiRecord } from "@/modules/pq/bid-notice/bidNoticeApi";
import { calculateHistoryParticipationRatios, groupParticipationRows } from "@/modules/pq/company-performance/domain/participationRatio";
import { participationRatioCellClassName, participationRatioHighlightSx } from "@/modules/pq/company-performance/presentation/participationRatioHighlight";
import type { EngineerProjectHistoryReviewRecord } from "@/modules/pq/engineer-performance-docs/api";

import { useRelatedProjectHistoryConditions } from "@/modules/pq/pq-participating-engineers/application/useRelatedProjectHistoryConditions";
import { useEngineerPerformanceDocuments } from "@/modules/pq/engineer-performance-docs/application/useEngineerPerformanceDocuments";
import { useEngineerPerformanceDocumentsQueries } from "@/modules/pq/engineer-performance-docs/application/useEngineerPerformanceDocumentsQueries";
import { projectHistoryDateSortValue } from "./domain/projectHistoryOrder";

const BidNoticeSelectDialog = dynamic(
  () => import("@/modules/pq/bid-notice/BidNoticeSelectDialog").then((module) => module.BidNoticeSelectDialog),
  { ssr: false },
);
const BidNoticeDetailPopup = dynamic(
  () => import("@/modules/pq/bid-notice/BidNoticeDetailPopup").then((module) => module.BidNoticeDetailPopup),
  { ssr: false },
);
const CompanyPerformanceDetailPopup = dynamic(
  () => import("@/modules/pq/company-performance/CompanyPerformanceDetailDialog").then((module) => module.CompanyPerformanceDetailPopup),
  { ssr: false },
);
const HwpxTemplateGenerationPanel = dynamic(
  () => import("@/modules/pq/engineer-performance-docs/HwpxTemplateGenerationPanel").then((module) => module.HwpxTemplateGenerationPanel),
  { ssr: false },
);

type EngineerDocumentRow = {
  birthDate: string;
  department: string;
  engineerId: string;
  jobField: string;
  name: string;
  position: string;
  specialtyField: string;
  selectedCount: number;
  status: string;
  documentValueConfigured: boolean;
};

type PerformanceHistoryRow = EngineerProjectHistoryReviewRecord & {
  engineerId: string;
  engineerName: string;
};

type ReviewSelectionClickEvent = {
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
};

const fieldSx = {
  ...compactFieldSx,
  minWidth: 180,
} as const;

const center = {
  align: "center",
  headerAlign: "center",
} as const;

const participationGroupKey = (row: EngineerProjectHistoryReviewRecord) =>
  JSON.stringify([row.engineerId, row.seq ? ["project", row.seq] : ["row", row.id]]);

type ReviewGridRow = EngineerProjectHistoryReviewRecord & {
  participationRatioContribution?: number;
};

const selectorGridHeight = { xs: 520, md: 580 } as const;
const DEFAULT_SELECTOR_PANEL_WIDTH = 440;
const SELECTOR_PANEL_MIN_WIDTH = 300;
const SELECTOR_PANEL_MAX_WIDTH = 1000;
const DEFAULT_HISTORY_CARD_HEIGHT = 520;
const HISTORY_CARD_MIN_HEIGHT = 320;
const HISTORY_CARD_MAX_HEIGHT = 900;
const HISTORY_CARD_RESERVED_HEIGHT = 80;
const reviewGridHeight = { xs: 240, md: "clamp(260px, calc(100dvh - 520px), 900px)" } as const;
const DEFAULT_HISTORY_SORT_MODEL: GridSortModel = [{ field: "contractFromDate", sort: "asc" }];
const text = (value: string | number | null | undefined) => String(value ?? "").trim();

const historySelectionKey = (row: PerformanceHistoryRow) => {
  const rowId = text(row.id);
  return rowId || `${row.engineerId}-${row.seq}`;
};

const formatMoney = (value: string | number | null | undefined) => {
  return formatLocalizedNumber(value, { emptyValue: "-" });
};

const formatDivisionRate = (value: string | number | null | undefined) => {
  if (value === null || value === undefined || value === "") {
    return "-";
  }
  return String(value);
};

const formatDivisionRateTotal = (value: number) => (value / 100).toFixed(2);

const formatDateYmd = (value: string | number | null | undefined) => {
  const raw = text(value);
  if (!raw) {
    return "";
  }

  const digits = raw.replace(/\D/g, "");
  if (digits.length >= 8) {
    return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
  }

  return raw;
};

const contractStartColumn = {
  field: "contractFromDate",
  headerName: "계약시작",
  width: 110,
  ...center,
  sortComparator: (left, right) => projectHistoryDateSortValue(left) - projectHistoryDateSortValue(right),
  valueFormatter: (value) => formatDateYmd(value),
} satisfies GridColDef<EngineerProjectHistoryReviewRecord>;

export function EngineerPerformanceDocumentsPage() {
  const { canCreate, canDelete, canRead, canUpdate } = useCurrentMenuPermission();
  const { showError, showSuccess } = useAppSnackbar();
  const tabQueryEnabled = useTabQueryEnabled(canRead);
  const currentSession = useMemo(() => readAuthSessionSnapshot(), []);
  const workDutyId = currentSession?.employeeNo ?? "";
  const [bidNoticeDialogOpen, setBidNoticeDialogOpen] = useState(false);
  const [bidNoticeDetailOpen, setBidNoticeDetailOpen] = useState(false);
  const [selectedBidNotice, setSelectedBidNotice] = useState<BidNoticeApiRecord | null>(null);
  const [keyword, setKeyword] = useState("");
  const [submittedKeyword, setSubmittedKeyword] = useState("");
  const [activeEngineerId, setActiveEngineerId] = useState("");
  const [performanceDetailSeq, setPerformanceDetailSeq] = useState<number | null>(null);
  const [selectedHistoryIds, setSelectedHistoryIds] = useState<string[]>([]);
  const [selectedReviewIds, setSelectedReviewIds] = useState<string[]>([]);
  const [historyPaginationModel, setHistoryPaginationModel] = useState<GridPaginationModel>({ page: 0, pageSize: DEFAULT_GRID_PAGE_SIZE });
  const [reviewPaginationModel, setReviewPaginationModel] = useState<GridPaginationModel>({ page: 0, pageSize: DEFAULT_GRID_PAGE_SIZE });
  const [historySortModel, setHistorySortModel] = useState<GridSortModel>(DEFAULT_HISTORY_SORT_MODEL);
  const [reviewSortModel, setReviewSortModel] = useState<GridSortModel>(DEFAULT_HISTORY_SORT_MODEL);
  const [selectedEngineerIds, setSelectedEngineerIds] = useState<string[]>([]);
  const [historySelectionAnchorId, setHistorySelectionAnchorId] = useState<string | null>(null);
  const [reviewSelectionAnchorId, setReviewSelectionAnchorId] = useState<string | null>(null);
  const [addConfirmOpen, setAddConfirmOpen] = useState(false);
  const [renumberReviewDialogOpen, setRenumberReviewDialogOpen] = useState(false);
  const [pendingBulkDeleteReviewIds, setPendingBulkDeleteReviewIds] = useState<string[] | null>(null);
  const [pendingBulkDeleteEngineerIds, setPendingBulkDeleteEngineerIds] = useState<string[] | null>(null);
  const [selectorPanelWidth, setSelectorPanelWidth] = useState(DEFAULT_SELECTOR_PANEL_WIDTH);
  const selectorPanelRestoreWidthRef = useRef(DEFAULT_SELECTOR_PANEL_WIDTH);
  const [selectorPanelCollapsed, setSelectorPanelCollapsed] = useState(false);
  const historyGridApiRef = useGridApiRef();
  const reviewGridApiRef = useGridApiRef();
  const [historyCardHeight, setHistoryCardHeight] = useViewportGridHeight({
    initial: DEFAULT_HISTORY_CARD_HEIGHT,
    min: HISTORY_CARD_MIN_HEIGHT,
    max: HISTORY_CARD_MAX_HEIGHT,
    offset: 380,
  });
  const historyGridHeight = Math.max(160, historyCardHeight - HISTORY_CARD_RESERVED_HEIGHT);

  const jobFieldReferences = useCommonCodeLevel3Options("PQ", "QA", { useYn: "Y" }, { enabled: canRead });
  const jobClassReferences = useCommonCodeLevel3Options("PQ", "DA", { useYn: "Y" }, { enabled: canRead });
  const specialtyFieldReferences = useCommonCodeLevel3Options("PQ", "PA", { useYn: "Y" }, { enabled: canRead });

  const {
    activeEngineerProfileQuery,
    certificationsQuery,
    documentValueSettingsQuery,
    engineersQuery,
    projectHistoryRowsQuery,
    reviewRowsQuery,
  } = useEngineerPerformanceDocumentsQueries({
    activeEngineerId,
    bidSeq: selectedBidNotice?.bidSeq ?? null,
    keyword: submittedKeyword,
    tabQueryEnabled,
    workDutyId,
  });

  const profiles = useMemo(() => engineersQuery.data ?? [], [engineersQuery.data]);
  const documentValueSettingsByEngineerId = useMemo(
    () => new Map((documentValueSettingsQuery.data ?? []).map((setting) => [setting.engineerId, setting])),
    [documentValueSettingsQuery.data],
  );
  const profilesByEngineerId = useMemo(
    () => new Map(profiles.map((profile) => [profile.summary.id, profile])),
    [profiles],
  );
  const certificateLabelByCode = useMemo(
    () => Object.fromEntries((certificationsQuery.data ?? []).map((item) => [item.certCode, item.certName])),
    [certificationsQuery.data],
  );
  const engineerRows = useMemo<EngineerDocumentRow[]>(
    () =>
      profiles.map((profile) => ({
        birthDate: profile.detail.birthDate,
        department: profile.summary.department,
        engineerId: profile.summary.id,
        jobField: profile.detail.jobField || profile.summary.workField,
        name: profile.summary.name,
        position: profile.summary.position,
        specialtyField: profile.detail.specialtyField,
        selectedCount: profile.careerDetails.length,
        status: profile.summary.status,
        documentValueConfigured: (() => {
          const setting = documentValueSettingsByEngineerId.get(profile.summary.id);
          return setting?.educationId != null && setting.licenseId != null;
        })(),
      })),
    [documentValueSettingsByEngineerId, profiles],
  );

  const selectedBidSeq = selectedBidNotice?.bidSeq ?? null;
  const conditionSettings = useRelatedProjectHistoryConditions(selectedBidSeq, tabQueryEnabled);

  const activeEngineerProfile = activeEngineerProfileQuery.data
    ?? profiles.find((profile) => profile.summary.id === activeEngineerId)
    ?? null;

  const activeEngineerHistoryRows = useMemo<PerformanceHistoryRow[]>(
    () =>
      (projectHistoryRowsQuery.data ?? []).map((row) => ({
        ...row,
        engineerName: activeEngineerProfile?.summary.name ?? row.engineerId,
      })),
    [activeEngineerProfile?.summary, projectHistoryRowsQuery.data],
  );

  const reviewRows = useMemo(() =>
    Array.from(groupParticipationRows(reviewRowsQuery.data ?? [], participationGroupKey).values()).flat(),
    [reviewRowsQuery.data],
  );
  const participationRatios = useMemo(() => calculateHistoryParticipationRatios(
    groupParticipationRows(
      projectHistoryRowsQuery.data ?? reviewRows,
      participationGroupKey,
    ),
  ), [projectHistoryRowsQuery.data, reviewRows]);
  const reviewGridRows = useMemo<ReviewGridRow[]>(() => {
    const countedProjects = new Set<string>();
    return reviewRows.map((row) => {
      const key = participationGroupKey(row);
      if (countedProjects.has(key)) return row;
      countedProjects.add(key);
      return { ...row, participationRatioContribution: participationRatios.get(key) ?? 0 };
    });
  }, [reviewRows, participationRatios]);
  const reviewRowById = useMemo(() => new Map(reviewRows.filter((row) => row.reviewId != null).map((row) => [String(row.reviewId), row])), [reviewRows]);
  const reviewRowIds = useMemo(() => reviewRows.filter((row) => row.reviewId != null).map((row) => String(row.reviewId)), [reviewRows]);
  const reviewSourceHistoryIdSet = useMemo(() => new Set(reviewRows.map((row) => text(row.id))), [reviewRows]);
  const availableHistoryRows = useMemo(
    () => Array.from(groupParticipationRows(
      activeEngineerHistoryRows.filter((row) => !reviewSourceHistoryIdSet.has(text(row.id))),
      participationGroupKey,
    ).values()).flat(),
    [activeEngineerHistoryRows, reviewSourceHistoryIdSet],
  );
  const selectedHistoryRows = useMemo(
    () => availableHistoryRows.filter((row) => selectedHistoryIds.includes(historySelectionKey(row))),
    [availableHistoryRows, selectedHistoryIds],
  );
  const historyRowIds = useMemo(() => availableHistoryRows.map(historySelectionKey), [availableHistoryRows]);
  const handleHistorySelectionModelChange = useCallback((model: GridRowSelectionModel) => {
    setSelectedHistoryIds(historyRowIds.filter((id) => model.type === "exclude" ? !model.ids.has(id) : model.ids.has(id)));
    setHistorySelectionAnchorId(null);
  }, [historyRowIds]);
  const handleReviewSelectionModelChange = useCallback((model: GridRowSelectionModel) => {
    setSelectedReviewIds(reviewRows.filter((row) => row.reviewId != null && (model.type === "exclude" ? !model.ids.has(row.reviewId) : model.ids.has(row.reviewId))).map((row) => String(row.reviewId)));
    setReviewSelectionAnchorId(null);
  }, [reviewRows]);
  const handleHistorySelection = useCallback(
    (id: string, event?: ReviewSelectionClickEvent, source: "row" | "checkbox" = "row") => {
      const isModifierClick = Boolean(event?.ctrlKey || event?.metaKey);
      const isRangeClick = Boolean(event?.shiftKey);

      setSelectedHistoryIds((current) => {
        if (!isModifierClick && !isRangeClick) {
          setHistorySelectionAnchorId(id);
          if (source === "checkbox") {
            return current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
          }
          return [id];
        }

        if (isRangeClick) {
          const orderedIds = historyGridApiRef.current?.getSortedRowIds().map(String) ?? historyRowIds;
          const anchorId = historySelectionAnchorId ?? current[current.length - 1] ?? id;
          const anchorIndex = orderedIds.indexOf(anchorId);
          const targetIndex = orderedIds.indexOf(id);

          if (anchorIndex < 0 || targetIndex < 0) {
            setHistorySelectionAnchorId(id);
            return Array.from(new Set([...current, id]));
          }

          const [start, end] = anchorIndex < targetIndex ? [anchorIndex, targetIndex] : [targetIndex, anchorIndex];
          const rangeIds = orderedIds.slice(start, end + 1);
          setHistorySelectionAnchorId(anchorId);
          return Array.from(new Set([...current, ...rangeIds]));
        }

        setHistorySelectionAnchorId(id);
        return current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      });
    },
    [historyGridApiRef, historyRowIds, historySelectionAnchorId],
  );

  const handleReviewSelection = useCallback(
    (reviewId: string, event?: ReviewSelectionClickEvent, source: "row" | "checkbox" = "row") => {
      const isModifierClick = Boolean(event?.ctrlKey || event?.metaKey);
      const isRangeClick = Boolean(event?.shiftKey);

      setSelectedReviewIds((current) => {
        if (!isModifierClick && !isRangeClick) {
          setReviewSelectionAnchorId(reviewId);
          if (source === "checkbox") {
            return current.includes(reviewId) ? current.filter((item) => item !== reviewId) : [...current, reviewId];
          }
          return [reviewId];
        }

        if (isRangeClick) {
          const orderedIds = reviewGridApiRef.current?.getSortedRowIds().map(String) ?? reviewRowIds;
          const anchorId = reviewSelectionAnchorId ?? current[current.length - 1] ?? reviewId;
          const anchorIndex = orderedIds.indexOf(anchorId);
          const targetIndex = orderedIds.indexOf(reviewId);

          if (anchorIndex < 0 || targetIndex < 0) {
            setReviewSelectionAnchorId(reviewId);
            return Array.from(new Set([...current, reviewId]));
          }

          const [start, end] = anchorIndex < targetIndex ? [anchorIndex, targetIndex] : [targetIndex, anchorIndex];
          const rangeIds = orderedIds.slice(start, end + 1);
          setReviewSelectionAnchorId(anchorId);
          return Array.from(new Set([...current, ...rangeIds]));
        }

        setReviewSelectionAnchorId(reviewId);
        return current.includes(reviewId) ? current.filter((item) => item !== reviewId) : [...current, reviewId];
      });
    },
    [reviewGridApiRef, reviewRowIds, reviewSelectionAnchorId],
  );
  const labelByJobField = jobFieldReferences.labelByValue;
  const labelByJobClass = jobClassReferences.labelByValue;
  const labelBySpecialtyField = specialtyFieldReferences.labelByValue;

  const documentActions = useEngineerPerformanceDocuments({
    activeEngineerId,
    bidSeq: selectedBidSeq,
    canCreate,
    canDelete,
    canUpdate,
    jobClassLabelByCode: labelByJobClass,
    getSortedReviewRows: () => (reviewGridApiRef.current?.getSortedRows() ?? []) as EngineerProjectHistoryReviewRecord[],
    onActiveEngineerDeleted: () => setActiveEngineerId(""),
    onReviewSelectionCleared: () => setSelectedHistoryIds([]),
    onReviewAdded: () => setAddConfirmOpen(false),
    onReviewDeleted: () => {
      setPendingBulkDeleteReviewIds(null);
      setSelectedReviewIds([]);
    },
    onReviewRenumbered: () => setRenumberReviewDialogOpen(false),
    pendingBulkDeleteEngineerIds,
    pendingBulkDeleteReviewIds,
    profiles,
    projectName: text(selectedBidNotice?.projectName),
    selectedHistoryRows,
    reviewRowById,
    reviewRows,
    showError,
    showSuccess,
  });

  const engineerColumns = useMemo<GridColDef<EngineerDocumentRow>[]>(
    () => [
      // { field: "engineerId", headerName: "기술인ID", width: 96, ...center },
      { field: "name", headerName: "성명", width: 92, ...center },
      { field: "birthDate", headerName: "생년월일", width: 105, ...center },
      { field: "position", headerName: "직위", width: 90, ...center },
      {
        field: "jobField",
        headerName: "직무분야",
        width: 110,
        ...center,
        valueFormatter: (value) => formatReferenceLabel(labelByJobField, value),
      },
      {
        field: "specialtyField",
        headerName: "전문분야",
        width: 110,
        ...center,
        valueFormatter: (value) => formatReferenceLabel(labelBySpecialtyField, value),
      },
      {
        field: "selectedEducation",
        headerName: "선택 학력",
        minWidth: 200,
        flex: 1,
        sortable: false,
        filterable: false,
        disableColumnMenu: true,
        renderCell: ({ row }) => {
          const profile = profilesByEngineerId.get(row.engineerId);
          const saved = documentValueSettingsByEngineerId.get(row.engineerId);
          const selectedId = saved?.educationId == null ? "" : String(saved.educationId);
          return (
            <Select
              fullWidth
              displayEmpty
              size="small"
              value={selectedId}
              disabled={!canUpdate || documentValueSettingsQuery.isFetching || !profile?.education.length || documentActions.saveInlineDocumentValueMutation.isPending}
              onClick={(event) => event.stopPropagation()}
              onMouseDown={(event) => event.stopPropagation()}
              onChange={(event) => {
                event.stopPropagation();
                documentActions.saveInlineDocumentValueMutation.mutate({
                  educationId: event.target.value ? Number(event.target.value) : null,
                  engineerId: row.engineerId,
                  licenseId: saved?.licenseId ?? null,
                });
              }}
              renderValue={(value) => {
                if (!value) return "선택 안 함";
                const education = profile?.education.find((item) => String(item.id) === String(value));
                return education ? `${education.schoolName} / ${education.major}` : "선택 안 함";
              }}
              sx={{ "& .MuiSelect-select": { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }}
            >
              <MenuItem value="">선택 안 함</MenuItem>
              {(profile?.education ?? []).map((education) => (
                <MenuItem key={education.id} value={education.id}>
                  {education.schoolName} / {education.major} / {education.endDate}
                </MenuItem>
              ))}
            </Select>
          );
        },
      },
      {
        field: "selectedCertificate",
        headerName: "선택 자격",
        minWidth: 200,
        flex: 1,
        sortable: false,
        filterable: false,
        disableColumnMenu: true,
        renderCell: ({ row }) => {
          const profile = profilesByEngineerId.get(row.engineerId);
          const saved = documentValueSettingsByEngineerId.get(row.engineerId);
          const selectedId = saved?.licenseId == null ? "" : String(saved.licenseId);
          return (
            <Select
              fullWidth
              displayEmpty
              size="small"
              value={selectedId}
              disabled={!canUpdate || documentValueSettingsQuery.isFetching || !profile?.certificates.length || documentActions.saveInlineDocumentValueMutation.isPending}
              onClick={(event) => event.stopPropagation()}
              onMouseDown={(event) => event.stopPropagation()}
              onChange={(event) => {
                event.stopPropagation();
                documentActions.saveInlineDocumentValueMutation.mutate({
                  educationId: saved?.educationId ?? null,
                  engineerId: row.engineerId,
                  licenseId: event.target.value ? Number(event.target.value) : null,
                });
              }}
              renderValue={(value) => {
                if (!value) return "선택 안 함";
                const certificate = profile?.certificates.find((item) => String(item.id) === String(value));
                return certificate ? `${certificateLabelByCode[certificate.certificateName] ?? certificate.certificateName} / ${certificate.licenseNo}` : "선택 안 함";
              }}
              sx={{ "& .MuiSelect-select": { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }}
            >
              <MenuItem value="">선택 안 함</MenuItem>
              {(profile?.certificates ?? []).map((certificate) => (
                <MenuItem key={certificate.id} value={certificate.id}>
                  {certificateLabelByCode[certificate.certificateName] ?? certificate.certificateName} / {certificate.licenseNo} / {certificate.issueDate}
                </MenuItem>
              ))}
            </Select>
          );
        },
      },
    ],
    [canUpdate, certificateLabelByCode, documentValueSettingsByEngineerId, documentValueSettingsQuery.isFetching, labelByJobField, labelBySpecialtyField, profilesByEngineerId, documentActions.saveInlineDocumentValueMutation],
  );

  const participationPositionColumn = useMemo(() => ({
    field: "jobClass",
    headerName: "책임정도",
    width: 130,
    ...center,
    valueFormatter: (value: unknown) => formatReferenceLabel(labelByJobClass, value),
  }), [labelByJobClass]);

  const participationRatioColumn = useMemo(() => ({
    field: "participationRatio",
    headerName: "참여도",
    type: "number",
    width: 90,
    ...center,
    rowSpanValueGetter: (_value, row) => participationGroupKey(row),
    valueGetter: (_value, row) => participationRatios.get(participationGroupKey(row)) ?? null,
    valueFormatter: (value: number | null) => value?.toFixed(2) ?? "",
    cellClassName: participationRatioCellClassName,
  } satisfies GridColDef<EngineerProjectHistoryReviewRecord>), [participationRatios]);

  const historyColumns = useMemo<GridColDef<PerformanceHistoryRow>[]>(() => [
      { field: "jobName", headerName: "용역명", minWidth: 220, flex: 1.2 },
      { field: "compName", headerName: "참여당시 회사", width: 150 },
      participationPositionColumn,
      { field: "grade", headerName: "참여당시 직위", width: 120, ...center },
      { field: "orderClient", headerName: "발주처", width: 150 },
      { field: "contractAmt", headerName: "계약금액", width: 120, align: "right", headerAlign: "center", valueFormatter: (value) => formatMoney(value) },
      { field: "ownAmt", headerName: "자사금액", width: 120, align: "right", headerAlign: "center", valueFormatter: (value) => formatMoney(value) },
      { field: "divisionRate", headerName: "지분율", width: 90, align: "right", headerAlign: "center", valueFormatter: (value) => formatDivisionRate(value) },
      contractStartColumn,
      { field: "contractToDate", headerName: "계약종료", width: 110, ...center, valueFormatter: (value) => formatDateYmd(value) },
      { field: "startDate", headerName: "참여시작", width: 110, ...center, valueFormatter: (value) => formatDateYmd(value) },
      { field: "endDate", headerName: "참여종료", width: 110, ...center, valueFormatter: (value) => formatDateYmd(value) },
      participationRatioColumn,
      { field: "duty", headerName: "담당업무", width: 120, ...center },
      { field: "proPart", headerName: "전문분야", width: 120, ...center },
      { field: "returnYn", headerName: "신고여부", width: 90, ...center },
    ],
    [participationPositionColumn, participationRatioColumn],
  );

  const reviewColumns = useMemo<GridColDef<EngineerProjectHistoryReviewRecord>[]>(() => [
      {
        field: "displayOrder",
        headerName: "순번",
        width: 75,
        ...center,
        editable: canUpdate,
        sortComparator: (left, right) => Number(left ?? Number.MAX_SAFE_INTEGER) - Number(right ?? Number.MAX_SAFE_INTEGER),
        renderEditCell: (params: GridRenderEditCellParams<EngineerProjectHistoryReviewRecord, number | null>) => (
          <TextField
            autoFocus
            fullWidth
            onChange={(event) => {
              const digitsOnly = event.target.value.replace(/\D/g, "");
              void params.api.setEditCellValue({ field: params.field, id: params.id, value: digitsOnly });
            }}
            onFocus={(event) => {
              // 순번을 편집할 때 기존 값을 전체 선택해 바로 입력한 값으로 대체할 수 있도록 한다.
              event.currentTarget.select();
            }}
            onClick={(event) => event.stopPropagation()}
            size="small"
            slotProps={{ htmlInput: { inputMode: "numeric", pattern: "[0-9]*" } }}
            value={params.value ?? ""}
            variant="standard"
          />
        ),
      },
      { field: "jobName", headerName: "용역명", minWidth: 220, flex: 1.2 },
      { field: "compName", headerName: "참여당시 회사", width: 150 },
      participationPositionColumn,
      { field: "grade", headerName: "참여당시 직위", width: 120, ...center },
      { field: "orderClient", headerName: "발주처", width: 150 },
      { field: "contractAmt", headerName: "계약금액", width: 120, align: "right", headerAlign: "center", valueFormatter: (value) => formatMoney(value) },
      { field: "ownAmt", headerName: "자사금액", width: 120, align: "right", headerAlign: "center", valueFormatter: (value) => formatMoney(value) },
      { field: "divisionRate", headerName: "지분율", width: 90, align: "right", headerAlign: "center", valueFormatter: (value) => formatDivisionRate(value) },
      contractStartColumn,
      { field: "contractToDate", headerName: "계약종료", width: 110, ...center, valueFormatter: (value) => formatDateYmd(value) },
      { field: "startDate", headerName: "참여시작", width: 110, ...center, valueFormatter: (value) => formatDateYmd(value) },
      { field: "endDate", headerName: "참여종료", width: 110, ...center, valueFormatter: (value) => formatDateYmd(value) },
      participationRatioColumn,
      { field: "duty", headerName: "담당업무", width: 120, ...center },
      { field: "proPart", headerName: "전문분야", width: 120, ...center },
      { field: "returnYn", headerName: "신고여부", width: 90, ...center },
    ],
    [canUpdate, participationPositionColumn, participationRatioColumn],
  );
  const orderedHistoryColumns = useMemo(() => {
    const order = [
      "jobName",
      "orderClient",
      "contractAmt",
      "ownAmt",
      "contractFromDate",
      "contractToDate",
      "startDate",
      "endDate",
      "participationRatio",
      "jobClass",
      "compName",
      "grade",
      "duty",
      "divisionRate",
      "proPart",
      "returnYn",
    ];
    const orderByField = new Map(order.map((field, index) => [field, index]));
    return historyColumns
      .filter((column) => orderByField.has(column.field))
      .sort((left, right) => orderByField.get(left.field)! - orderByField.get(right.field)!)
      .map<GridColDef<PerformanceHistoryRow>>((column) => ({
        ...column,
        rowSpanValueGetter: column.rowSpanValueGetter ?? ((_value, row) => historySelectionKey(row)),
      }));
  }, [historyColumns]);
  const orderedReviewColumns = useMemo(() => {
    const order = [
      "displayOrder",
      "jobName",
      "orderClient",
      "contractAmt",
      "ownAmt",
      "contractFromDate",
      "contractToDate",
      "startDate",
      "endDate",
      "participationRatio",
      "jobClass",
      "compName",
      "grade",
      "duty",
      "divisionRate",
      "proPart",
      "returnYn",
    ];
    const orderByField = new Map(order.map((field, index) => [field, index]));
    return reviewColumns
      .filter((column) => orderByField.has(column.field))
      .sort((left, right) => orderByField.get(left.field)! - orderByField.get(right.field)!)
      .map<GridColDef<EngineerProjectHistoryReviewRecord>>((column) => ({
        ...column,
        rowSpanValueGetter: column.rowSpanValueGetter ?? ((_value, row) => row.reviewId ?? row.id),
      }));
  }, [reviewColumns]);

  const resetHistoryViewOrder = () => {
    setHistorySortModel(DEFAULT_HISTORY_SORT_MODEL);
    setReviewSortModel(DEFAULT_HISTORY_SORT_MODEL);
    setHistoryPaginationModel((current) => ({ ...current, page: 0 }));
    setReviewPaginationModel((current) => ({ ...current, page: 0 }));
  };

  const handleLoad = () => {
    if (!canRead || !selectedBidNotice) {
      return;
    }
    resetHistoryViewOrder();
    setSelectedHistoryIds([]);
    setHistorySelectionAnchorId(null);
    setSelectedReviewIds([]);
    setReviewSelectionAnchorId(null);
    setPendingBulkDeleteReviewIds(null);
    setPerformanceDetailSeq(null);
    setSubmittedKeyword(keyword.trim());
    void engineersQuery.refetch();
    if (activeEngineerId) {
      void projectHistoryRowsQuery.refetch();
    }
  };

  const handleReset = () => {
    resetHistoryViewOrder();
    setKeyword("");
    setSubmittedKeyword("");
    setActiveEngineerId("");
    setSelectedHistoryIds([]);
    setSelectedReviewIds([]);
    setReviewSelectionAnchorId(null);
    setPendingBulkDeleteReviewIds(null);
  };

  function openBulkDeleteConfirm() {
    if (selectedReviewIds.length === 0) {
      return;
    }
    setPendingBulkDeleteReviewIds(selectedReviewIds);
  }

  function openEngineerDeleteConfirm() {
    if (selectedEngineerIds.length === 0) {
      return;
    }
    setPendingBulkDeleteEngineerIds(selectedEngineerIds);
  }

  return (
    <>
      <Box>
      <PageHeader
        title="기술인실적 문서생성"
      />

      {!canRead ? (
        <Alert severity="warning">기술인실적 문서를 조회할 권한이 없습니다.</Alert>
      ) : (
        <Stack spacing={2}>
          <Card variant="outlined">
            <CardContent>
              <Grid container spacing={1.5}>
                <Grid size={{ xs: 12, md: 7 }}>
                  <Stack direction="row" spacing={1}>
                    <TextField
                      fullWidth
                      label="공고명"
                      placeholder="공고문을 선택하세요"
                      size="small"
                      sx={fieldSx}
                      value={selectedBidNotice?.projectName ?? ""}
                      slotProps={{ input: { readOnly: true } }}
                    />
                    <Button
                      disabled={!canRead}
                      onClick={() => setBidNoticeDialogOpen(true)}
                      startIcon={<SearchOutlinedIcon />}
                      sx={{ flex: "0 0 auto", minWidth: 88, whiteSpace: "nowrap" }}
                      type="button"
                      variant="outlined"
                    >
                      선택
                    </Button>
                    <Button
                      disabled={!selectedBidNotice || !canRead}
                      onClick={() => setBidNoticeDetailOpen(true)}
                      startIcon={<VisibilityOutlinedIcon />}
                      sx={{ flex: "0 0 auto", minWidth: 112, whiteSpace: "nowrap" }}
                      type="button"
                      variant="outlined"
                    >
                      상세보기
                    </Button>
                  </Stack>
                </Grid>
                {selectedBidNotice ? (
                  <>
                <Grid size={{ xs: 12, sm: 6, md: 2 }}>
                  <TextField
                    fullWidth
                    label="발주처"
                    size="small"
                    sx={fieldSx}
                    value={text(selectedBidNotice?.orderClientName ?? selectedBidNotice?.orderClient)}
                    slotProps={{ input: { readOnly: true } }}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 1.5 }}>
                  <TextField
                    fullWidth
                    label="공고일"
                    size="small"
                    sx={fieldSx}
                    value={text(selectedBidNotice?.announceDate).slice(0, 10)}
                    slotProps={{ input: { readOnly: true } }}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 1.5 }}>
                  <TextField
                    fullWidth
                    label="입찰등록 마감"
                    size="small"
                    sx={fieldSx}
                    value={text(selectedBidNotice?.bidClosingDate).slice(0, 10)}
                    slotProps={{ input: { readOnly: true } }}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 4, md: 2 }}>
                  <TextField
                    fullWidth
                    label="기술인 검색"
                    onChange={(event) => setKeyword(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        handleLoad();
                      }
                    }}
                    size="small"
                    sx={fieldSx}
                    value={keyword}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 8, md: 10 }}>
                  <Box sx={{ alignItems: "center", display: "flex", justifyContent: { xs: "flex-start", sm: "flex-end" }, gap: 1, flexWrap: "wrap" }}>
                    <Button disabled={!canRead || !selectedBidNotice || engineersQuery.isFetching} onClick={handleLoad} startIcon={<SearchOutlinedIcon />} variant="contained">
                      조회
                    </Button>
                    <Button onClick={handleReset} startIcon={<RefreshOutlinedIcon />} variant="outlined">
                      초기화
                    </Button>
                  </Box>
                </Grid>
                  </>
                ) : null}
              </Grid>
            </CardContent>
          </Card>
          <Box
            sx={{
              alignItems: { xs: "start", xl: "stretch" },
              display: "grid",
              gap: 2,
              gridTemplateColumns: { xs: "1fr", lg: selectorPanelCollapsed ? "minmax(0, 1fr)" : `${selectorPanelWidth}px minmax(0, 1fr)` },
            }}
          >
            {!selectorPanelCollapsed ? <ResizableCard
              maxWidth={SELECTOR_PANEL_MAX_WIDTH}
              minWidth={SELECTOR_PANEL_MIN_WIDTH}
              onWidthChange={setSelectorPanelWidth}
              onResizeHandleClick={(edge) => {
                if (edge !== "right") return;
                if (selectorPanelWidth >= SELECTOR_PANEL_MAX_WIDTH) {
                  setSelectorPanelWidth(selectorPanelRestoreWidthRef.current);
                  return;
                }
                selectorPanelRestoreWidthRef.current = selectorPanelWidth;
                setSelectorPanelWidth(SELECTOR_PANEL_MAX_WIDTH);
              }}
              resizeEdges={["right"]}
              handleSx={attachedVerticalResizeHandleSx}
              width={selectorPanelWidth}
              sx={{ display: "flex", flexDirection: "column", height: { xs: "auto", lg: "100%" }, width: { xs: "100%", lg: selectorPanelWidth } }}
              variant="outlined"
            >
              <CardContent sx={{ display: "flex", flex: 1, flexDirection: "column", minHeight: 0 }}>
                <Box sx={{ alignItems: "center", display: "flex", justifyContent: "space-between", gap: 1, mb: 1.5 }}>
                  <Box>
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                      <Typography sx={{ fontWeight: 800 }} variant="h6">
                        선택 기술인 목록
                      </Typography>
                      <Tooltip title="카드 오른쪽을 넓게 조젇하여 학력과 자격을 선택하세요">
                        <InfoOutlinedIcon color="primary" fontSize="small" sx={{ cursor: "help" }} />
                      </Tooltip>
                    </Stack>
                  </Box>
                  <Box sx={{ alignItems: "center", display: "flex", gap: 0.5 }}>
                    <Chip label={`${engineerRows.length}명`} size="small" variant="outlined" />
                    <IconButton
                      aria-label="선택한 기술인 삭제"
                      color="error"
                      disabled={!canDelete || selectedEngineerIds.length === 0 || documentActions.deleteEngineerMutation.isPending}
                      onClick={openEngineerDeleteConfirm}
                      size="small"
                      title="선택한 기술인 삭제"
                    >
                      <DeleteOutlineOutlinedIcon fontSize="small" />
                    </IconButton>
                    <IconButton
                      aria-label="기술인별 검토결과 엑셀로 내보내기"
                      disabled={!selectedBidNotice || profiles.length === 0 || engineersQuery.isFetching || documentActions.downloadReviewWorkbookMutation.isPending}
                      onClick={() => void documentActions.downloadReviewWorkbookMutation.mutateAsync()}
                      size="small"
                      title={documentActions.downloadReviewWorkbookMutation.isPending ? "엑셀 생성 중" : "기술인별 검토결과 엑셀로 내보내기"}
                    >
                      <FileDownloadOutlinedIcon fontSize="small" />
                    </IconButton>
                  </Box>
                </Box>
                <Box sx={{ flex: { xs: "0 0 auto", xl: 1 }, minHeight: 0 }}>
                <EnterpriseDataGrid<EngineerDocumentRow>
                  checkboxSelection
                  disableRowSelectionExcludeModel
                  columns={engineerColumns}
                  disableRowSelectionOnClick
                  getRowId={(row) => row.engineerId}
                  hideFooter
                  hideFooterSelectedRowCount
                  loading={engineersQuery.isLoading || engineersQuery.isFetching}
                  onRowClick={(params: GridRowParams<EngineerDocumentRow>) => {
                    if (params.row.engineerId !== activeEngineerId) resetHistoryViewOrder();
                    setActiveEngineerId(params.row.engineerId);
                    setSelectedHistoryIds([]);
                    setHistorySelectionAnchorId(null);
                    setSelectedReviewIds([]);
                    setReviewSelectionAnchorId(null);
                    setPendingBulkDeleteReviewIds(null);
                    setPerformanceDetailSeq(null);
                  }}
                  getRowClassName={(params) =>
                    documentValueSettingsQuery.isSuccess && !params.row.documentValueConfigured
                      ? "document-value-setting-required"
                      : ""
                  }
                  onRowSelectionModelChange={(model: GridRowSelectionModel) => {
                    setSelectedEngineerIds(Array.from(model.ids, String));
                  }}
                  paginationMode="server"
                  rowCount={engineerRows.length}
                  rows={engineerRows}
                  rowSelectionModel={{ ids: new Set(selectedEngineerIds), type: "include" }}
                  columnHeaderHeight={36}
                  rowHeight={35}
                  showToolbar={false}
                  wrapperMinHeight={{ ...selectorGridHeight, lg: "100%" }}
                  sx={{
                    border: 0,
                    height: { ...selectorGridHeight, lg: "100%" },
                    "& .MuiDataGrid-row:hover": { cursor: "pointer" },
                    "& .MuiDataGrid-main": { overflow: "hidden" },
                    "& .MuiDataGrid-virtualScroller": {
                      overflowY: "auto",
                      overscrollBehavior: "contain",
                    },
                    "& .MuiDataGrid-row.document-value-setting-required": {
                      backgroundColor: "#fff8d6 !important",
                    },
                    "& .MuiDataGrid-row.document-value-setting-required:hover": {
                      backgroundColor: "#ffefad !important",
                    },
                  }}
                />
                </Box>
              </CardContent>
            </ResizableCard> : null}

            <Box
              sx={{
                display: "grid",
                gap: 2,
                gridTemplateRows: "auto auto",
                minWidth: 0,
              }}
            >
              <ResizableCard
                height={historyCardHeight}
                maxHeight={HISTORY_CARD_MAX_HEIGHT}
                minHeight={HISTORY_CARD_MIN_HEIGHT}
                onHeightChange={setHistoryCardHeight}
                resizeEdges={["bottom"]}
                sx={{
                  height: { xs: "auto", lg: historyCardHeight },
                  minWidth: 0,
                }}
                variant="outlined"
              >
                <CardContent sx={{ boxSizing: "border-box", display: "flex", flexDirection: "column", height: "100%", minHeight: 0, pb: 0 }}>
                  <Box sx={{ alignItems: "center", display: "flex", justifyContent: "space-between", gap: 1, mb: 1.5 }}>
                    <Box>
                      <Typography sx={{ fontWeight: 800 }} variant="h6">
                        선택한 기술인의 프로젝트 이력
                      </Typography>
                      <Typography color="text.secondary" variant="body2">
                        {activeEngineerProfile
                          ? `${activeEngineerProfile.summary.name} / ${activeEngineerProfile.summary.department || "-"}`
                          : "기술인을 선택하세요."}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                      <Chip label={`${availableHistoryRows.length}건`} size="small" variant="outlined" />
                      <Tooltip title={selectorPanelCollapsed ? "선택 기술인 목록 펼치기" : "선택 기술인 목록 접기"}>
                        <IconButton
                          aria-label={selectorPanelCollapsed ? "선택 기술인 목록 펼치기" : "선택 기술인 목록 접기"}
                          color="primary"
                          onClick={() => setSelectorPanelCollapsed((collapsed) => !collapsed)}
                          size="small"
                        >
                          {selectorPanelCollapsed ? <KeyboardDoubleArrowRightOutlinedIcon fontSize="small" /> : <KeyboardDoubleArrowLeftOutlinedIcon fontSize="small" />}
                        </IconButton>
                      </Tooltip>
                      <Button
                        disabled={!canCreate || selectedHistoryRows.length === 0}
                        onClick={() => setAddConfirmOpen(true)}
                        startIcon={<AddOutlinedIcon />}
                        size="small"
                        variant="contained"
                      >
                        추가
                      </Button>
                    </Stack>
                  </Box>
                  <Box sx={{ minHeight: 0 }}>
                    <EnterpriseDataGrid<PerformanceHistoryRow>
                      apiRef={historyGridApiRef}
                      checkboxSelection
                      columns={orderedHistoryColumns}
                      enableRowClickCheckboxSelection={false}
                      getRowId={(row) => historySelectionKey(row)}
                      hideFooterSelectedRowCount
                      loading={projectHistoryRowsQuery.isLoading || projectHistoryRowsQuery.isFetching}
                      onRowClick={(params: GridRowParams<PerformanceHistoryRow>, event) => {
                        handleHistorySelection(historySelectionKey(params.row), event);
                      }}
                      onRowDoubleClick={(params: GridRowParams<PerformanceHistoryRow>) => {
                        if (params.row.seq) {
                          setPerformanceDetailSeq(params.row.seq);
                        }
                      }}
                      onPaginationModelChange={setHistoryPaginationModel}
                      onRowSelectionModelChange={handleHistorySelectionModelChange}
                      onSortModelChange={setHistorySortModel}
                      paginationModel={historyPaginationModel}
                      pageSizeOptions={[25, 50, 100]}
                      rows={availableHistoryRows}
                      rowSpanning
                      rowSelectionModel={{ type: "include", ids: new Set(selectedHistoryIds) }}
                      sortModel={historySortModel}
                      columnHeaderHeight={36}
                      rowHeight={30}
                      showPageNumbers
                      showToolbar={false}
                      wrapperMinHeight={historyGridHeight}
                      sx={{
                        ...participationRatioHighlightSx,
                        border: 0,
                        height: historyGridHeight,
                        "& .MuiDataGrid-row:hover": { cursor: "pointer" },
                        "& .MuiDataGrid-main": { overflow: "hidden" },
                        "& .MuiDataGrid-virtualScroller": {
                          overflowY: "auto",
                          overscrollBehavior: "contain",
                        },
                      }}
                    />
                  </Box>
                </CardContent>
              </ResizableCard>

              <Card variant="outlined">
                <CardContent sx={{ "&:last-child": { pb: 0 } }}>
                  <Box
                    sx={{
                      alignItems: { xs: "flex-start", xl: "center" },
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 1.5,
                      justifyContent: "space-between",
                      mb: 1.5,
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 800 }} variant="h6">
                        문서 생성할 프로젝트 참여이력
                      </Typography>
                    </Box>
                    <Box
                      sx={{
                        alignItems: "center",
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 1,
                        justifyContent: "flex-end",
                        ml: "auto",
                        minWidth: 0,
                      }}
                    >
                      <RelatedProjectHistoryConditionsPanel
                        disabled={(!canCreate && !canUpdate) || engineersQuery.isFetching || profiles.length === 0}
                        onSaved={async (conditions) => {
                          await documentActions.syncReviewResults(conditions);
                          resetHistoryViewOrder();
                          setSelectedHistoryIds([]);
                          setHistorySelectionAnchorId(null);
                          setSelectedReviewIds([]);
                          setReviewSelectionAnchorId(null);
                          setPendingBulkDeleteReviewIds(null);
                        }}
                        settings={conditionSettings}
                      />
                      <Chip color="success" label={`검토결과 ${reviewRows.length}건`} size="small" />
                      <Button
                        disabled={!canUpdate || !reviewRows.some((row) => row.reviewId != null) || documentActions.renumberReviewMutation.isPending}
                        onClick={() => setRenumberReviewDialogOpen(true)}
                        size="small"
                        startIcon={<FormatListNumberedOutlinedIcon />}
                        variant="outlined"
                      >
                        현재 정렬로 순번 저장
                      </Button>
                      <Button
                        color="error"
                        disabled={!canDelete || selectedReviewIds.length === 0}
                        onClick={openBulkDeleteConfirm}
                        startIcon={<DeleteOutlineOutlinedIcon />}
                        size="small"
                        variant="outlined"
                      >
                        체크 항목 삭제
                      </Button>
                    </Box>
                  </Box>
                  <EnterpriseDataGrid<ReviewGridRow>
                    checkboxSelection
                    apiRef={reviewGridApiRef}
                    columns={orderedReviewColumns}
                    enableRowClickCheckboxSelection={false}
                    getRowId={(row) => row.reviewId ?? row.id}
                    isRowSelectable={(params) => params.row.reviewId != null}
                    hideFooterSelectedRowCount
                    loading={reviewRowsQuery.isLoading || reviewRowsQuery.isFetching}
                    onCellClick={(params, event) => {
                      if (canUpdate && params.field === "displayOrder") {
                        params.api.startCellEditMode({ field: params.field, id: params.id });
                        event.stopPropagation();
                      }
                    }}
                    onRowClick={(params: GridRowParams<EngineerProjectHistoryReviewRecord>, event) => {
                      if (params.row.reviewId != null) {
                        handleReviewSelection(String(params.row.reviewId), event);
                      }
                    }}
                    onRowSelectionModelChange={handleReviewSelectionModelChange}
                    onRowDoubleClick={(params: GridRowParams<EngineerProjectHistoryReviewRecord>, event) => {
                      const clickedField = event.target instanceof HTMLElement
                        ? event.target.closest(".MuiDataGrid-cell")?.getAttribute("data-field")
                        : null;
                      if (clickedField === "displayOrder") {
                        return;
                      }
                      if (params.row.seq) {
                        setPerformanceDetailSeq(params.row.seq);
                      }
                    }}
                    editMode="cell"
                    onPaginationModelChange={setReviewPaginationModel}
                    onProcessRowUpdateError={() => undefined}
                    onSortModelChange={setReviewSortModel}
                    pageSizeOptions={[25, 50, 100]}
                    paginationModel={reviewPaginationModel}
                    processRowUpdate={canUpdate ? documentActions.processReviewRowUpdate : undefined}
                    rows={reviewGridRows}
                    rowSpanning
                    rowSelectionModel={{ type: "include", ids: new Set(selectedReviewIds.map(Number)) }}
                    sortModel={reviewSortModel}
                    summaryColumns={[
                      { field: "contractAmt", label: "계약금액", format: (value) => formatMoney(value) },
                      { field: "ownAmt", label: "자사금액", format: (value) => formatMoney(value) },
                      { field: "divisionRate", label: "지분율", format: formatDivisionRateTotal },
                      { field: "participationRatioContribution", label: "참여도 합계", format: (value) => value.toFixed(2) },
                    ]}
                    columnHeaderHeight={36}
                    rowHeight={30}
                    showPageNumbers
                    exportFileNamePrefix="관련공사 참여이력 검토결과"
                    showPrintButton={false}
                    showToolbar
                    showXlsxExportButton
                    wrapperMinHeight={reviewGridHeight}
                    sx={{
                      ...participationRatioHighlightSx,
                      border: 0,
                      height: reviewGridHeight,
                      "& .MuiDataGrid-row:hover": { cursor: "pointer" },
                      "& .MuiDataGrid-main": { overflow: "hidden" },
                      "& .MuiDataGrid-virtualScroller": {
                        overflowY: "auto",
                        overscrollBehavior: "contain",
                      },
                    }}
                  />
                </CardContent>
              </Card>
            </Box>
          </Box>
          <HwpxTemplateGenerationPanel bidNotice={selectedBidNotice} open profiles={profiles} relatedProjectHistoryConditions={conditionSettings.conditions} showParticipantListButton />
        </Stack>
      )}

      {bidNoticeDialogOpen ? (
        <BidNoticeSelectDialog
          open
          onClose={() => setBidNoticeDialogOpen(false)}
          stateCacheKey="engineer-performance-docs:bid-notice-select"
          onSelect={(record) => {
            resetHistoryViewOrder();
            setSelectedBidNotice(record);
            setBidNoticeDialogOpen(false);
            setKeyword("");
            setSubmittedKeyword("");
            setActiveEngineerId("");
            setPerformanceDetailSeq(null);
            setSelectedHistoryIds([]);
            setHistorySelectionAnchorId(null);
            setSelectedReviewIds([]);
            setReviewSelectionAnchorId(null);
            setAddConfirmOpen(false);
            setPendingBulkDeleteReviewIds(null);
          }}
        />
      ) : null}
      {bidNoticeDetailOpen ? (
        <BidNoticeDetailPopup
          bidSeq={selectedBidNotice?.bidSeq ?? null}
          onClose={() => setBidNoticeDetailOpen(false)}
          open
          readOnly
        />
      ) : null}
      <ConfirmActionDialog
        confirmColor="primary"
        confirmLabel="추가"
        loading={documentActions.addReviewMutation.isPending}
        message="선택한 기술인의 프로젝트 이력을 관련공사 참여이력 검토결과에 추가합니다."
        onClose={() => setAddConfirmOpen(false)}
        onConfirm={() => void documentActions.addReviewMutation.mutateAsync()}
        open={addConfirmOpen}
        targetLabel={`${selectedHistoryRows.length}건`}
        title="검토결과 추가 확인"
      />
      <ConfirmDeleteDialog
        loading={documentActions.deleteReviewMutation.isPending}
        onClose={() => {
          setPendingBulkDeleteReviewIds(null);
        }}
        onConfirm={() => void documentActions.deleteReviewMutation.mutateAsync()}
        open={Boolean(pendingBulkDeleteReviewIds?.length)}
        targetLabel={pendingBulkDeleteReviewIds?.length ? `${pendingBulkDeleteReviewIds.length}건` : undefined}
      />
      <ConfirmActionDialog
        confirmLabel="순번 적용"
        loading={documentActions.renumberReviewMutation.isPending}
        message="현재 Grid 정렬 순서대로 관련공사 참여이력 검토결과 순번을 다시 저장하시겠습니까?"
        onClose={() => setRenumberReviewDialogOpen(false)}
        onConfirm={() => void documentActions.renumberReviewMutation.mutate()}
        open={renumberReviewDialogOpen}
        title="순번 일괄 적용 확인"
      />
      <ConfirmDeleteDialog
        loading={documentActions.deleteEngineerMutation.isPending}
        onClose={() => {
          setPendingBulkDeleteEngineerIds(null);
        }}
        onConfirm={() => void documentActions.deleteEngineerMutation.mutateAsync()}
        open={Boolean(pendingBulkDeleteEngineerIds?.length)}
        targetLabel={pendingBulkDeleteEngineerIds?.length ? `${pendingBulkDeleteEngineerIds.length}명` : undefined}
      />
      {performanceDetailSeq ? (
        <CompanyPerformanceDetailPopup onClose={() => setPerformanceDetailSeq(null)} open seq={performanceDetailSeq} />
      ) : null}
      </Box>
    </>
    );
}
