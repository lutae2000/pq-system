"use client";

import { DateTimeInput } from "@/components/common/DateTimeInput";
import { parseDateInput } from "@/modules/common/formatters";

import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import CheckOutlinedIcon from "@mui/icons-material/CheckOutlined";
import {
  Autocomplete,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  MenuItem,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import type { GridColDef, GridRowParams, GridRowSelectionModel } from "@mui/x-data-grid";
import { useMemo, useState } from "react";

import { EnterpriseDataGrid } from "@/components/common/EnterpriseDataGrid";
import { standardFieldSx } from "@/components/common/FormControls";
import type { ConstructionTypeRecord } from "@/modules/code/construction-types/api";
import type {
  PqParticipatingEngineerProjectHistoryConditionOperator,
  PqParticipatingEngineerProjectHistoryConditionType,
  PqParticipatingEngineerProjectHistoryConditionValueType,
  RelatedProjectHistoryConditionOption,
} from "@/modules/pq/pq-participating-engineers/api";
import { useRelatedProjectHistoryConditionQueries } from "@/modules/pq/pq-participating-engineers/application/usePqEngineerRelatedQueries";

import { describeProjectHistoryConditionGroups, type RelatedProjectHistoryCondition } from "./domain/projectHistoryCondition";

export type { RelatedProjectHistoryCondition } from "./domain/projectHistoryCondition";

type PqProjectHistoryConditionsDialogProps = {
  applyLoading?: boolean;
  disabled?: boolean;
  onApply: (conditions: RelatedProjectHistoryCondition[]) => void | Promise<void>;
  onClose: () => void;
  open: boolean;
  value: RelatedProjectHistoryCondition[];
};

type CodeOption = {
  code: string;
  label: string;
  valueType?: PqParticipatingEngineerProjectHistoryConditionValueType;
};

type ConditionValueOption = RelatedProjectHistoryConditionOption;

type ConstructionKindRow = {
  id: string;
  level1Code: string;
  level1Name: string;
  level2Code: string;
  level2Name: string;
  level3Code: string;
  level3Name: string;
};

type OutlineCategoryRow = {
  id: string;
  code: string;
  name: string;
};

type OutlineDetailRow = {
  id: string;
  categoryCode: string;
  categoryName: string;
  code: string;
  name: string;
  valueType: PqParticipatingEngineerProjectHistoryConditionValueType;
};

const conditionTypeLabels: Record<PqParticipatingEngineerProjectHistoryConditionType, string> = {
  constructionKind: "공종",
  general: "일반조건",
  outline: "상세조건",
};

const operatorLabels: Record<PqParticipatingEngineerProjectHistoryConditionOperator, string> = {
  "=": "같음",
  "!=": "다름",
  ">=": "이상",
  "<=": "이하",
  ">": "초과",
  "<": "미만",
  LIKE: "포함",
  BETWEEN: "범위",
};

const operatorsByValueType: Record<PqParticipatingEngineerProjectHistoryConditionValueType, PqParticipatingEngineerProjectHistoryConditionOperator[]> = {
  code: ["="],
  date: ["=", ">", ">=", "<", "<=", "BETWEEN"],
  number: ["=", ">=", "<=", ">", "<", "BETWEEN"],
  text: ["=", "LIKE", "!="],
};

const constructionTypePathKey = (...codes: Array<string | null | undefined>) => codes.map((code) => code ?? "").join("\u0000");

const optionLabel = (code: string, name: string) => (name ? `${code} - ${name}` : code);

const createConditionId = () => {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return `condition-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

const defaultOperator = (valueType: PqParticipatingEngineerProjectHistoryConditionValueType) =>
  valueType === "number" || valueType === "date" ? ">=" : "=";

const metadataValueType = (refValue1: string | null | undefined): PqParticipatingEngineerProjectHistoryConditionValueType | undefined => {
  if (!refValue1) return undefined;
  try {
    const metadata = JSON.parse(refValue1) as { valueType?: string };
    const valueType = metadata.valueType?.trim().toLowerCase();
    if (valueType === "code" || valueType === "number" || valueType === "date" || valueType === "text") return valueType;
  } catch {
    return undefined;
  }
  return undefined;
};

const generalConditionValueType = (refValue1?: string | null): PqParticipatingEngineerProjectHistoryConditionValueType => {
  const configuredValueType = metadataValueType(refValue1);
  if (configuredValueType) return configuredValueType;
  return "text";
};

const conditionValueType = (condition: RelatedProjectHistoryCondition): PqParticipatingEngineerProjectHistoryConditionValueType => {
  if (condition.conditionType === "constructionKind") {
    return "code";
  }
  if (condition.valueType === "code" || condition.valueType === "number" || condition.valueType === "date") {
    return condition.valueType;
  }
  return "text";
};

const normalizeLogicalOperator = (operator: string | undefined, index: number): "AND" | "OR" => {
  // The first item has no previous condition to join with. Keeping it as AND
  // prevents a stale OR value from being sent after conditions are removed.
  if (index === 0) {
    return "AND";
  }
  return operator === "OR" ? "OR" : "AND";
};

const normalizeCondition = (
  condition: RelatedProjectHistoryCondition,
  index: number,
  valueType: PqParticipatingEngineerProjectHistoryConditionValueType,
): RelatedProjectHistoryCondition => {
  const availableOperators = operatorsByValueType[valueType];
  const candidateOperator = condition.operator;
  const operator = candidateOperator && availableOperators.includes(candidateOperator) ? candidateOperator : defaultOperator(valueType);

  return {
    ...condition,
    logicalOperator: normalizeLogicalOperator(condition.logicalOperator, index),
    operator,
    valueTo: operator === "BETWEEN" ? condition.valueTo : "",
    valueType,
  };
};

const needsValueInput = (condition: RelatedProjectHistoryCondition) => condition.conditionType !== "constructionKind";

const valueLabel = (condition: RelatedProjectHistoryCondition) => {
  if (condition.conditionType === "outline") {
    return "조회값";
  }
  if (condition.valueType === "date") {
    return "일자";
  }
  return "조건값";
};

const conditionGridSx = {
  border: "1px solid",
  borderColor: "#d6e0eb",
  borderRadius: 2,
  bgcolor: "#ffffff",
  height: 430,
  "& .MuiDataGrid-columnHeaders": {
    bgcolor: "#eff6ff",
  },
  "& .MuiDataGrid-cell, & .MuiDataGrid-columnHeader": {
    borderColor: "#e2e8f0",
  },
  "& .MuiDataGrid-row:hover": {
    cursor: "pointer",
  },
} as const;

function includesKeyword(values: string[], keyword: string) {
  const normalized = keyword.trim().toLowerCase();
  if (!normalized) {
    return true;
  }
  return values.some((value) => value.toLowerCase().includes(normalized));
}

function buildConstructionRows(records: ConstructionTypeRecord[]): ConstructionKindRow[] {
  const level1NameByCode = new Map<string, string>();
  const level2NameByPath = new Map<string, string>();

  for (const record of records) {
    if (record.codeLevel === 1 && record.level1Code) {
      level1NameByCode.set(record.level1Code, record.codeName);
    }
    if (record.codeLevel === 2 && record.level1Code && record.level2Code) {
      level2NameByPath.set(constructionTypePathKey(record.level1Code, record.level2Code), record.codeName);
    }
  }

  return records
    .filter((record) => record.codeLevel === 3 && record.level1Code && record.level2Code && record.level3Code)
    .map((record) => ({
      id: constructionTypePathKey(record.level1Code, record.level2Code, record.level3Code),
      level1Code: record.level1Code,
      level1Name: level1NameByCode.get(record.level1Code) ?? "",
      level2Code: record.level2Code,
      level2Name: level2NameByPath.get(constructionTypePathKey(record.level1Code, record.level2Code)) ?? "",
      level3Code: record.level3Code,
      level3Name: record.codeName,
    }))
    .sort(
      (left, right) =>
        left.level1Code.localeCompare(right.level1Code) ||
        left.level2Code.localeCompare(right.level2Code) ||
        left.level3Code.localeCompare(right.level3Code),
    );
}

export function PqProjectHistoryConditionsDialog({
  applyLoading = false,
  disabled = false,
  onApply,
  onClose,
  open,
  value,
}: PqProjectHistoryConditionsDialogProps) {
  const [conditionType, setConditionType] = useState<PqParticipatingEngineerProjectHistoryConditionType>("constructionKind");
  const [keyword, setKeyword] = useState("");
  const [draft, setDraft] = useState<RelatedProjectHistoryCondition[]>(() =>
    value.map((condition) => condition.logicalOperator === "OR"
      ? { ...condition, orGroupStart: condition.orGroupStart ?? 0 }
      : condition),
  );
  const [selectedOutlineCategoryCode, setSelectedOutlineCategoryCode] = useState("");
  const [constructionSelection, setConstructionSelection] = useState<GridRowSelectionModel>({
    type: "include",
    ids: new Set(),
  });

  const { constructionTypes: constructionTypesQuery, conditionOptions: conditionOptionsQuery, generalConditions: generalConditionsQuery, outlineCodes: outlineCodesQuery } = useRelatedProjectHistoryConditionQueries(open);

  const conditionOptionsByCode = useMemo(
    () => new Map((conditionOptionsQuery.data ?? []).map((group) => [group.conditionCode, group.options])),
    [conditionOptionsQuery.data],
  );

  const valueTypeByGeneralCode = useMemo(
    () => new Map((conditionOptionsQuery.data ?? []).map((group) => [group.conditionCode, group.valueType])),
    [conditionOptionsQuery.data],
  );

  const constructionRows = useMemo(() => buildConstructionRows(constructionTypesQuery.data ?? []), [constructionTypesQuery.data]);
  const checkedConstructionRows = useMemo(
    () => constructionRows.filter((row) => constructionSelection.ids.has(row.id)),
    [constructionRows, constructionSelection],
  );

  const outlineCategoryRows = useMemo<OutlineCategoryRow[]>(
    () =>
      (outlineCodesQuery.data ?? [])
        .filter((code) => code.level2Code.startsWith("Z") && code.level3Code === "")
        .map((code) => ({ code: code.level2Code, id: code.level2Code, name: code.codeName }))
        .sort((left, right) => left.code.localeCompare(right.code)),
    [outlineCodesQuery.data],
  );

  const selectedOutlineCategory = outlineCategoryRows.find((row) => row.code === selectedOutlineCategoryCode) ?? outlineCategoryRows[0];
  const activeOutlineCategoryCode = selectedOutlineCategory?.code ?? "";

  const outlineDetailRows = useMemo<OutlineDetailRow[]>(
    () =>
      (outlineCodesQuery.data ?? [])
        .filter((code) => code.level2Code === activeOutlineCategoryCode && code.level3Code)
        .map((code) => ({
          categoryCode: code.level2Code,
          categoryName: selectedOutlineCategory?.name ?? "",
          code: code.level3Code,
          id: constructionTypePathKey(code.level2Code, code.level3Code),
          name: code.codeDetailName || code.codeName,
          valueType: metadataValueType(code.refValue1) ?? "text",
        })),
    [activeOutlineCategoryCode, outlineCodesQuery.data, selectedOutlineCategory?.name],
  );

  const filteredConstructionRows = useMemo(
    () =>
      constructionRows.filter((row) =>
        includesKeyword(
          [row.level1Code, row.level1Name, row.level2Code, row.level2Name, row.level3Code, row.level3Name],
          keyword,
        ),
      ),
    [constructionRows, keyword],
  );

  const filteredGeneralRows = useMemo(
    () => {
      const rows = (generalConditionsQuery.data ?? []).map((code) => ({
        code: `${code.level2Code}${code.level3Code}`,
        label: code.codeDetailName || code.codeName,
        valueType: valueTypeByGeneralCode.get(`${code.level2Code}${code.level3Code}`) ?? generalConditionValueType(code.refValue1),
      }));
      return rows.filter((row) => includesKeyword([row.code, row.label], keyword));
    },
    [generalConditionsQuery.data, keyword, valueTypeByGeneralCode],
  );

  const filteredOutlineCategoryRows = useMemo(
    () => outlineCategoryRows.filter((row) => includesKeyword([row.code, row.name], keyword)),
    [outlineCategoryRows, keyword],
  );

  const filteredOutlineDetailRows = useMemo(
    () => outlineDetailRows.filter((row) => includesKeyword([row.code, row.name, row.categoryCode, row.categoryName], keyword)),
    [keyword, outlineDetailRows],
  );

  const commitDraft = (updater: (current: RelatedProjectHistoryCondition[]) => RelatedProjectHistoryCondition[]) => {
    setDraft((current) => describeProjectHistoryConditionGroups(
      updater(current).map((condition, index) => ({
        ...condition,
        logicalOperator: normalizeLogicalOperator(condition.logicalOperator, index),
      })),
    ).rows.map(({ condition }) => condition));
  };

  const addConstructionConditions = (rows: ConstructionKindRow[], groupWithOr: boolean) => {
    commitDraft((current) => {
      const existingPaths = new Set(current
        .filter((condition) => condition.conditionType === "constructionKind")
        .map((condition) => constructionTypePathKey(condition.level1Code, condition.level2Code, condition.level3Code)));
      const newRows = rows.filter((row) => !existingPaths.has(row.id));
      const groupStart = current.length;
      const newConditions = newRows.map<RelatedProjectHistoryCondition>((row, index) => ({
        conditionType: "constructionKind",
        id: createConditionId(),
        label: [
          optionLabel(row.level1Code, row.level1Name),
          optionLabel(row.level2Code, row.level2Name),
          optionLabel(row.level3Code, row.level3Name),
        ].join(" / "),
        level1Code: row.level1Code,
        level2Code: row.level2Code,
        level3Code: row.level3Code,
        logicalOperator: groupWithOr && index > 0 ? "OR" : "AND",
        ...(groupWithOr && index > 0 ? { orGroupStart: groupStart } : {}),
        operator: "=",
        value: row.level3Code,
        valueType: "code",
      }));
      return [...current, ...newConditions];
    });
  };

  const addCheckedConstructionConditions = () => {
    addConstructionConditions(checkedConstructionRows, true);
    setConstructionSelection({ type: "include", ids: new Set() });
  };

  const addCondition = (condition: RelatedProjectHistoryCondition) => {
    commitDraft((current) => [...current, condition]);
  };

  const removeCondition = (id: string) => {
    commitDraft((current) => {
      const removedIndex = current.findIndex((condition) => condition.id === id);
      if (removedIndex < 0) return current;
      return current.filter((condition) => condition.id !== id).map((condition) => {
        const start = condition.orGroupStart;
        if (start === undefined || start < removedIndex) return condition;
        return { ...condition, orGroupStart: start === removedIndex ? undefined : start - 1 };
      });
    });
  };

  const updateCondition = (id: string, patch: Partial<RelatedProjectHistoryCondition>) => {
    commitDraft((current) =>
      current.map((condition) => {
        if (condition.id !== id) {
          return condition;
        }
        const next = { ...condition, ...patch };
        if (patch.valueType && !operatorsByValueType[patch.valueType].includes(next.operator ?? "=")) {
          next.operator = defaultOperator(patch.valueType);
          next.valueTo = "";
        }
        if (patch.operator && patch.operator !== "BETWEEN") {
          next.valueTo = "";
        }
        return next;
      }),
    );
  };

  const { rows: groupedRows, expression } = describeProjectHistoryConditionGroups(draft.map((condition, index) => {
    const configuredType = condition.conditionType === "general" ? valueTypeByGeneralCode.get(condition.generalCode ?? "") : undefined;
    const valueType = configuredType ?? conditionValueType(condition);
    const hasOptions = condition.conditionType === "general" && Boolean(conditionOptionsByCode.get(condition.generalCode ?? "")?.length);
    const usesTextInput = needsValueInput(condition) && valueType === "code" && !hasOptions;
    return normalizeCondition(condition, index, usesTextInput ? "text" : valueType);
  }));
  const normalizedDraft = groupedRows.map(({ condition }) => condition);
  const hasUnselectedOrGroup = normalizedDraft.some(
    (condition) => condition.logicalOperator === "OR" && condition.orGroupStart === undefined,
  );
  const hasIncompleteConditions = normalizedDraft.some((condition) => {
    if (!needsValueInput(condition)) return false;
    const valid = (value?: string) => condition.valueType === "date" ? Boolean(parseDateInput(value ?? "", "date")) : Boolean(value?.trim());
    return !valid(condition.value) || (condition.operator === "BETWEEN" && !valid(condition.valueTo));
  });

  const handleApply = () => {
    if (!hasIncompleteConditions && !hasUnselectedOrGroup) onApply(normalizedDraft);
  };

  const constructionColumns = useMemo<GridColDef<ConstructionKindRow>[]>(
    () => [
      { field: "level1Name", headerName: "1레벨", flex: 1, minWidth: 120 },
      { field: "level2Name", headerName: "2레벨", flex: 1, minWidth: 140 },
      { field: "level3Name", headerName: "3레벨", flex: 1, minWidth: 140 },
    ],
    [],
  );

  const generalColumns = useMemo<GridColDef<CodeOption>[]>(
    () => [
      { field: "code", headerName: "구분", width: 130 },
      { field: "label", headerName: "구분명", flex: 1, minWidth: 220 },
    ],
    [],
  );

  const outlineCategoryColumns = useMemo<GridColDef<OutlineCategoryRow>[]>(
    () => [
      { field: "code", headerName: "구분", width: 100 },
      { field: "name", headerName: "구분명", flex: 1, minWidth: 150 },
    ],
    [],
  );

  const outlineDetailColumns = useMemo<GridColDef<OutlineDetailRow>[]>(
    () => [
      { field: "categoryName", headerName: "개요구분", flex: 1, minWidth: 140 },
      { field: "name", headerName: "세부개요항목", flex: 1.2, minWidth: 160 },
    ],
    [],
  );

  const selectedOutlineCategorySelectionModel = useMemo<GridRowSelectionModel>(
    () => ({
      ids: activeOutlineCategoryCode ? new Set([activeOutlineCategoryCode]) : new Set(),
      type: "include",
    }),
    [activeOutlineCategoryCode],
  );

  return (
    <Dialog fullWidth maxWidth="lg" onClose={onClose} open={open}>
      <DialogTitle sx={{ pb: 1 }}>
        <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", gap: 1 }}>
          <Box>
            <Typography sx={{ fontWeight: 800 }} variant="h6">
              {"관련 공사 참여 이력 조건"}
            </Typography>
            <Typography color="text.secondary" variant="body2">
              {"공종, 일반조건, 상세조건 중 필요한 조건을 선택해 후보 기술인를 조회합니다."}
            </Typography>
          </Box>
          <Chip label={`${draft.length}개 조건`} size="small" variant="outlined" />
        </Stack>
      </DialogTitle>
      <Divider />
      <DialogContent sx={{ p: 2.5 }}>
        <Stack spacing={2}>
          <Stack direction="row" sx={{ alignItems: "center", gap: 2, flexWrap: "wrap" }}>
            <TextField
              label="공종명"
              onChange={(event) => setKeyword(event.target.value)}
              size="small"
              sx={{ ...standardFieldSx, width: 260 }}
              value={keyword}
            />
            <RadioGroup
              onChange={(event) => setConditionType(event.target.value as PqParticipatingEngineerProjectHistoryConditionType)}
              row
              value={conditionType}
            >
              <FormControlLabel control={<Radio size="small" />} label="공종" value="constructionKind" />
              <FormControlLabel control={<Radio size="small" />} label="일반조건" value="general" />
              <FormControlLabel control={<Radio size="small" />} label="상세조건" value="outline" />
            </RadioGroup>
          </Stack>

          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 1fr) 460px" } }}>
            <Box>
              {conditionType === "constructionKind" ? (
                <Stack spacing={1}>
                  <EnterpriseDataGrid<ConstructionKindRow>
                    checkboxSelection
                    columns={constructionColumns}
                    disableRowSelectionExcludeModel
                    getRowId={(row) => row.id}
                    hideFooterSelectedRowCount
                    keepNonExistentRowsSelected
                    loading={constructionTypesQuery.isLoading || constructionTypesQuery.isFetching}
                    onRowDoubleClick={(params: GridRowParams<ConstructionKindRow>) => {
                      if (!disabled && !applyLoading) addConstructionConditions([params.row], false);
                    }}
                    onRowSelectionModelChange={setConstructionSelection}
                    pageSizeOptions={[20, 40, 100]}
                    rowSelectionModel={constructionSelection}
                    rows={filteredConstructionRows}
                    showCellVerticalBorder
                    showColumnVerticalBorder
                    sx={conditionGridSx}
                  />
                  <Button
                    disabled={disabled || applyLoading || checkedConstructionRows.length === 0}
                    onClick={addCheckedConstructionConditions}
                    size="small"
                    sx={{ alignSelf: "flex-end" }}
                    type="button"
                    variant="outlined"
                  >
                    {checkedConstructionRows.length > 0 ? `추가 (${checkedConstructionRows.length})` : "추가"}
                  </Button>
                </Stack>
              ) : null}

              {conditionType === "general" ? (
                <EnterpriseDataGrid<CodeOption>
                  columns={generalColumns}
                  getRowId={(row) => row.code}
                  hideFooterSelectedRowCount
                  loading={generalConditionsQuery.isLoading || generalConditionsQuery.isFetching}
                  onRowDoubleClick={(params: GridRowParams<CodeOption>) =>
                    addCondition({
                      conditionType: "general",
                      generalCode: params.row.code,
                      id: createConditionId(),
                      label: `${params.row.code} - ${params.row.label}`,
                      logicalOperator: "AND",
                      operator: defaultOperator(params.row.valueType ?? generalConditionValueType()),
                      value: "",
                      valueType: params.row.valueType ?? generalConditionValueType(),
                    })
                  }
                  pageSizeOptions={[20, 40, 100]}
                  rows={filteredGeneralRows}
                  showCellVerticalBorder
                  showColumnVerticalBorder
                  sx={conditionGridSx}
                />
              ) : null}

              {conditionType === "outline" ? (
                <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "0.85fr 1.15fr" } }}>
                  <EnterpriseDataGrid<OutlineCategoryRow>
                    columns={outlineCategoryColumns}
                    getRowId={(row) => row.id}
                    hideFooterSelectedRowCount
                    loading={outlineCodesQuery.isLoading || outlineCodesQuery.isFetching}
                    onRowClick={(params: GridRowParams<OutlineCategoryRow>) => setSelectedOutlineCategoryCode(params.row.code)}
                    pageSizeOptions={[20, 40, 100]}
                    rowSelectionModel={selectedOutlineCategorySelectionModel}
                    rows={filteredOutlineCategoryRows}
                    showCellVerticalBorder
                    showColumnVerticalBorder
                    sx={conditionGridSx}
                  />
                  <EnterpriseDataGrid<OutlineDetailRow>
                    columns={outlineDetailColumns}
                    getRowId={(row) => row.id}
                    hideFooterSelectedRowCount
                    loading={outlineCodesQuery.isLoading || outlineCodesQuery.isFetching}
                    onRowDoubleClick={(params: GridRowParams<OutlineDetailRow>) =>
                      addCondition({
                        conditionType: "outline",
                        id: createConditionId(),
                        label: `${params.row.categoryName} / ${params.row.name}`,
                        logicalOperator: "AND",
                        operator: defaultOperator(params.row.valueType),
                        outlineCategoryCode: params.row.categoryCode,
                        outlineSubcategoryCode: params.row.code,
                        value: "",
                        valueType: params.row.valueType,
                      })
                    }
                    pageSizeOptions={[20, 40, 100]}
                    rows={filteredOutlineDetailRows}
                    showCellVerticalBorder
                    showColumnVerticalBorder
                    sx={conditionGridSx}
                  />
                </Box>
              ) : null}
            </Box>

            <Stack spacing={1}>
              <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>
                <Typography sx={{ fontWeight: 800 }} variant="body2">
                  {"선택 조건"}
                </Typography>
                <Button color="inherit" disabled={disabled || draft.length === 0} onClick={() => setDraft([])} size="small">
                  {"전체 삭제"}
                </Button>
              </Stack>
              {normalizedDraft.length > 1 && !hasUnselectedOrGroup && (
                <Typography color="text.secondary" variant="body2" sx={{ overflowWrap: "anywhere" }}>
                  조회 순서 <Box component="strong">{expression}</Box>
                </Typography>
              )}
              <Stack spacing={0.75} sx={{ maxHeight: 430, overflow: "auto", pr: 0.5 }}>
                {draft.length === 0 ? (
                  <Box
                    sx={{
                      alignItems: "center",
                      border: "1px dashed",
                      borderColor: "divider",
                      borderRadius: 1,
                      display: "flex",
                      justifyContent: "center",
                      minHeight: 120,
                    }}
                  >
                    <Typography color="text.secondary" variant="body2">
                      {conditionType === "constructionKind"
                        ? "공종을 체크하고 추가를 누르세요."
                        : "조건을 더블클릭해 추가하세요."}
                    </Typography>
                  </Box>
                ) : (
                  groupedRows.map(({ condition, options }, index) => {
                    const valueType = conditionValueType(condition);
                    const availableOperators = operatorsByValueType[valueType];
                    const operator = condition.operator ?? defaultOperator(valueType);
                    const valueOptions =
                      condition.conditionType === "general" && valueType === "code"
                        ? conditionOptionsByCode.get(condition.generalCode ?? "") ?? []
                        : [];
                    const hasValueOptions = valueOptions.length > 0;
                    const selectedValueOption =
                      valueOptions.find((option) => option.value === (condition.value ?? "")) ??
                      (condition.value ? { value: condition.value, label: condition.value } : null);

                    return (
                      <Box
                        key={condition.id}
                        sx={{
                          border: "1px solid",
                          borderColor: "divider",
                          borderRadius: 1,
                          px: 1,
                          py: 1,
                        }}
                      >
                        <Stack direction="row" sx={{ alignItems: "center", gap: 1 }}>
                          <Chip label={`#${index + 1}`} size="small" />
                          <Chip label={conditionTypeLabels[condition.conditionType]} size="small" />
                          <Typography sx={{ flex: 1, minWidth: 0 }} variant="body2">
                            {condition.label}
                          </Typography>
                          <IconButton
                            aria-label="조건 삭제"
                            color="error"
                            disabled={disabled}
                            onClick={() => removeCondition(condition.id)}
                            size="small"
                          >
                            <DeleteOutlineOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Stack>
                        <Box
                          sx={{
                            display: "grid",
                            gap: 0.75,
                            gridTemplateColumns: needsValueInput(condition)
                              ? operator === "BETWEEN"
                                ? { xs: "1fr", sm: "minmax(90px, 0.65fr) repeat(2, minmax(0, 1.35fr)) minmax(90px, 0.65fr)" }
                                : { xs: "1fr", sm: "minmax(90px, 0.65fr) minmax(0, 1.7fr) minmax(90px, 0.65fr)" }
                              : { xs: "1fr", sm: "150px" },
                            mt: 1,
                          }}
                        >
                          <TextField
                            disabled={disabled || index === 0}
                            label="논리연산자"
                            onChange={(event) =>
                              updateCondition(condition.id, {
                                logicalOperator: event.target.value === "OR" ? "OR" : "AND",
                                orGroupStart: undefined,
                              })
                            }
                            select
                            size="small"
                            sx={standardFieldSx}
                            value={index === 0 ? "AND" : condition.logicalOperator ?? "AND"}
                          >
                            <MenuItem value="AND">AND</MenuItem>
                            <MenuItem value="OR">OR</MenuItem>
                          </TextField>
                          {needsValueInput(condition) && hasValueOptions ? (
                            <Autocomplete<ConditionValueOption, false, false, false>
                              disabled={disabled}
                              getOptionLabel={(option) => option.label}
                              isOptionEqualToValue={(option, selected) => option.value === selected.value}
                              onChange={(_, option) => updateCondition(condition.id, { value: option?.value ?? "" })}
                              options={valueOptions}
                              renderInput={(params) => (
                                <TextField
                                  {...params}
                                  label={valueLabel(condition)}
                                  size="small"
                                  sx={standardFieldSx}
                                />
                              )}
                              value={selectedValueOption}
                            />
                          ) : null}
                          {needsValueInput(condition) && !hasValueOptions ? valueType === "date" ? (
                            <DateTimeInput
                              disabled={disabled}
                              label={operator === "BETWEEN" ? `${valueLabel(condition)} 시작` : valueLabel(condition)}
                              mode="date"
                              onChange={(value) => updateCondition(condition.id, { value })}
                              value={condition.value ?? ""}
                            />
                          ) : (
                            <TextField
                              disabled={disabled}
                              label={operator === "BETWEEN" ? `${valueLabel(condition)} 시작` : valueLabel(condition)}
                              onChange={(event) => updateCondition(condition.id, { value: event.target.value })}
                              placeholder={condition.conditionType === "outline" ? "예: 1000" : undefined}
                              size="small"
                              sx={standardFieldSx}
                              type={valueType === "number" ? "number" : "text"}
                              value={condition.value ?? ""}
                            />
                          ) : null}
                          {operator === "BETWEEN" ? valueType === "date" ? (
                            <DateTimeInput
                              disabled={disabled}
                              label={`${valueLabel(condition)} 끝`}
                              mode="date"
                              onChange={(valueTo) => updateCondition(condition.id, { valueTo })}
                              value={condition.valueTo ?? ""}
                            />
                          ) : (
                            <TextField
                              disabled={disabled}
                              label={`${valueLabel(condition)} 끝`}
                              onChange={(event) => updateCondition(condition.id, { valueTo: event.target.value })}
                              placeholder={condition.conditionType === "outline" ? "예: 2000" : undefined}
                              size="small"
                              sx={standardFieldSx}
                              type={valueType === "number" ? "number" : "text"}
                              value={condition.valueTo ?? ""}
                            />
                          ) : null}
                          {needsValueInput(condition) ? (
                            <TextField
                              disabled={disabled}
                              label="연산자"
                              onChange={(event) =>
                                updateCondition(condition.id, {
                                  operator: event.target.value as PqParticipatingEngineerProjectHistoryConditionOperator,
                                })
                              }
                              select
                              size="small"
                              sx={standardFieldSx}
                              value={operator}
                            >
                              {availableOperators.map((item) => (
                                <MenuItem key={item} value={item}>
                                  {operatorLabels[item]}
                                </MenuItem>
                              ))}
                            </TextField>
                          ) : null}
                        </Box>
                        {condition.logicalOperator === "OR" && (
                          <TextField
                            disabled={disabled}
                            error={condition.orGroupStart === undefined}
                            fullWidth
                            label="OR로 묶을 앞 조건"
                            onChange={(event) => updateCondition(condition.id, { orGroupStart: Number(event.target.value) })}
                            required
                            select
                            size="small"
                            sx={{ ...standardFieldSx, mt: 0.75 }}
                            value={condition.orGroupStart ?? ""}
                          >
                            {options.map(({ start, expression: previousExpression }) => (
                              <MenuItem key={start} value={start}>
                                {previousExpression}
                              </MenuItem>
                            ))}
                          </TextField>
                        )}
                      </Box>
                    );
                  })
                )}
              </Stack>
            </Stack>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 2.5, py: 1.5 }}>
        {hasUnselectedOrGroup ? (
          <Typography color="error" sx={{ mr: "auto" }} variant="body2">OR로 묶을 앞 조건을 선택해 주세요.</Typography>
        ) : hasIncompleteConditions ? (
          <Typography color="error" sx={{ mr: "auto" }} variant="body2">비어 있는 조건값이나 범위의 끝값을 입력해 주세요.</Typography>
        ) : null}
        <Button color="inherit" disabled={applyLoading} onClick={onClose} type="button" variant="outlined">
          {"취소"}
        </Button>
        <Button disabled={disabled || applyLoading || hasIncompleteConditions || hasUnselectedOrGroup} onClick={handleApply} startIcon={<CheckOutlinedIcon />} type="button" variant="contained">
          {"적용"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

