"use client";

import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import {
  Box,
  Button,
  Card,
  CardContent,
  Divider,
  FormControlLabel,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import { useCallback, useEffect, useMemo, useState } from "react";

import { AutoCompleteField } from "@/components/common/AutoCompleteField";
import { ConfirmActionDialog } from "@/components/common/ConfirmActionDialog";
import { standardFieldSx } from "@/components/common/FormControls";
import { SearchPanel } from "@/components/common/SearchPanel";
import { useCurrentMenuPermission } from "@/lib/permissions/useCurrentMenuPermission";
import { useAppSnackbar } from "@/lib/providers/AppSnackbarProvider";
import { useDepartmentReferenceInvalidation } from "@/modules/system/departments/application/useDepartmentReferenceInvalidation";
import { useMoveDepartment } from "./application/useMoveDepartment";
import { getDepartmentPlacementError, indexDepartmentTree, type DepartmentTreeNode, type DropPlacement } from "./domain/hierarchy";
import { DepartmentOrganizationTree } from "./presentation/DepartmentOrganizationTree";
import {
  createDepartment,
  getDepartment,
  listDepartments,
  type DepartmentRecord,
  type DepartmentPosition,
  type DepartmentSearchParams,
  type DepartmentUpsertRequest,
  updateDepartment,
} from "./api";

type DepartmentFilters = {
  keyword: string;
  useYn: string;
};

const initialFilters: DepartmentFilters = {
  keyword: "",
  useYn: "true",
};

type DepartmentFormState = {
  costDept: string;
  deptCode: string;
  deptName: string;
  parentDeptCode: string;
  mhYn: boolean;
  sortSeq: string;
  terminateDate: string;
  useYn: boolean;
};

const defaultForm = (): DepartmentFormState => ({
  costDept: "",
  deptCode: "",
  deptName: "",
  parentDeptCode: "",
  mhYn: false,
  sortSeq: "0001",
  terminateDate: "2999-12-31",
  useYn: true,
});

const toFormState = (record: DepartmentRecord): DepartmentFormState => ({
  costDept: record.costDept ?? "",
  deptCode: record.deptCode,
  deptName: record.deptName,
  parentDeptCode: record.parentDeptCode ?? "",
  mhYn: record.mhYn,
  sortSeq: record.sortSeq,
  terminateDate: record.terminateDate ?? "",
  useYn: record.useYn,
});

const buildRequest = (form: DepartmentFormState): DepartmentUpsertRequest => ({
  costDept: form.costDept.trim() || null,
  deptCode: form.deptCode.trim(),
  deptName: form.deptName.trim(),
  parentDeptCode: form.parentDeptCode.trim() || null,
  mhYn: form.mhYn,
  sortSeq: form.sortSeq.trim(),
  terminateDate: form.terminateDate.trim() || null,
  useYn: form.useYn,
});

const toBooleanFilter = (value: string) => {
  if (value === "true") {
    return true;
  }
  if (value === "false") {
    return false;
  }
  return null;
};

const compareDepartments = (left: DepartmentRecord, right: DepartmentRecord) => {
  const order = (value: string) => /^[+-]?\d+$/.test(value.trim()) ? Number(value) : Infinity;
  const leftSort = order(left.sortSeq);
  const rightSort = order(right.sortSeq);
  if (leftSort !== rightSort) {
    return leftSort - rightSort;
  }
  return left.sortSeq.localeCompare(right.sortSeq) || left.deptCode.localeCompare(right.deptCode);
};

const buildDepartmentTree = (records: DepartmentRecord[]): DepartmentTreeNode<DepartmentRecord>[] => {
  const nodes = new Map<string, DepartmentTreeNode<DepartmentRecord>>(
    records.map((record) => [record.deptCode, { record, children: [] }]),
  );
  const roots: DepartmentTreeNode<DepartmentRecord>[] = [];

  records.forEach((record) => {
    const node = nodes.get(record.deptCode);
    if (!node) {
      return;
    }

    const parentCode = record.parentDeptCode;
    if (!parentCode || parentCode === record.deptCode) {
      roots.push(node);
      return;
    }

    const parentNode = nodes.get(parentCode);
    if (!parentNode) {
      roots.push(node);
      return;
    }

    parentNode.children.push(node);
  });

  const sortTree = (treeNode: DepartmentTreeNode<DepartmentRecord>): DepartmentTreeNode<DepartmentRecord> => ({
    ...treeNode,
    children: [...treeNode.children].sort((left, right) => compareDepartments(left.record, right.record)).map(sortTree),
  });

  return roots.sort((left, right) => compareDepartments(left.record, right.record)).map(sortTree);
};

const collectAncestorCodes = (deptCode: string | null, parentByCode: Map<string, string | null>) => {
  const ancestors: string[] = [];
  const visited = new Set<string>();
  let current = deptCode;

  while (current) {
    const parentCode = parentByCode.get(current);
    if (!parentCode || parentCode === current || visited.has(parentCode)) {
      break;
    }

    ancestors.push(parentCode);
    visited.add(parentCode);
    current = parentCode;
  }

  return ancestors;
};

const useYnOptions = [
  { label: "사용", value: "true" },
  { label: "미사용", value: "false" },
];

export function DepartmentManagementPage() {
  const invalidateDepartmentReferences = useDepartmentReferenceInvalidation();
  const moveDepartment = useMoveDepartment();
  const { canCreate, canRead, canUpdate } = useCurrentMenuPermission();
  const [records, setRecords] = useState<DepartmentRecord[]>([]);
  const [visibleCodes, setVisibleCodes] = useState<Set<string> | null>(null);
  const [pendingMove, setPendingMove] = useState<{ deptCode: string; position: DepartmentPosition; label: string } | null>(null);
  const [confirmSave, setConfirmSave] = useState(false);
  const [filters, setFilters] = useState<DepartmentFilters>(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState<DepartmentFilters>(initialFilters);
  const [selectedDeptCode, setSelectedDeptCode] = useState<string | null>(null);
  const [collapsedDeptCodes, setCollapsedDeptCodes] = useState<string[]>([]);
  const [draft, setDraft] = useState<DepartmentFormState>(() => defaultForm());
  const [isNewDepartment, setIsNewDepartment] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const { showError, showSuccess } = useAppSnackbar();
  const canSave = isNewDepartment ? canCreate : canUpdate;
  const hasKeywordFilter = Boolean(appliedFilters.keyword.trim());
  const canDrag = canRead && canUpdate && !hasKeywordFilter && !loading && !saving && !moveDepartment.isPending;

  const selectedDepartment = useMemo(
    () => records.find((item) => item.deptCode === selectedDeptCode) ?? null,
    [records, selectedDeptCode],
  );

  const fullDepartmentTree = useMemo(() => buildDepartmentTree(records), [records]);
  const departmentTree = useMemo(
    () => visibleCodes ? buildDepartmentTree(records.filter((item) => visibleCodes.has(item.deptCode))) : fullDepartmentTree,
    [fullDepartmentTree, records, visibleCodes],
  );
  const departmentPositions = useMemo(() => indexDepartmentTree(fullDepartmentTree), [fullDepartmentTree]);
  const draftCode = draft.deptCode.trim();
  const draftBranchHeight = isNewDepartment ? 1 : departmentPositions.get(draftCode)?.height ?? 1;
  const parentOptions = useMemo(() => records.flatMap((record) => {
    if (!record.useYn) {
      return record.deptCode === draft.parentDeptCode
        ? [{ label: `${record.deptName} (${record.deptCode})`, value: record.deptCode, disabled: true }]
        : [];
    }
    const position = departmentPositions.get(record.deptCode);
    if (!position || getDepartmentPlacementError(draftCode, draftBranchHeight, position)) return [];
    return [{ label: `${record.deptName} (${record.deptCode})`, value: record.deptCode }];
  }), [departmentPositions, draft.parentDeptCode, draftBranchHeight, draftCode, records]);

  const parentByCode = useMemo(
    () =>
      new Map(records.map((record) => [record.deptCode, record.parentDeptCode])),
    [records],
  );

  const collapsedDeptCodeSet = useMemo(() => new Set(collapsedDeptCodes), [collapsedDeptCodes]);
  const selectedPath = useMemo(() => {
    if (!selectedDepartment) return [];
    const namesByCode = new Map(records.map((item) => [item.deptCode, item.deptName]));
    const ancestors = collectAncestorCodes(selectedDepartment.deptCode, parentByCode).reverse();
    return [...ancestors, selectedDepartment.deptCode].flatMap((code) => {
      const name = namesByCode.get(code);
      return name ? [name] : [];
    });
  }, [parentByCode, records, selectedDepartment]);

  const handleToggleExpand = useCallback((deptCode: string) => {
    setCollapsedDeptCodes((current) => current.includes(deptCode)
      ? current.filter((code) => code !== deptCode)
      : [...current, deptCode]);
  }, []);

  const queueMove = useCallback((deptCode: string, target?: DepartmentRecord, placement: DropPlacement = "inside") => {
    if (!canDrag) return;
    const source = records.find((item) => item.deptCode === deptCode);
    if (!source) return;
    const targetParent = target ? parentByCode.get(target.deptCode) : null;
    const position: DepartmentPosition = placement === "inside"
      ? { parentCode: target?.deptCode ?? null, after: false }
      : {
          parentCode: records.some((item) => item.deptCode === targetParent) ? targetParent ?? null : null,
          siblingCode: target?.deptCode,
          after: placement === "after",
        };
    if (position.parentCode && position.parentCode !== source.parentDeptCode
      && !records.some((item) => item.deptCode === position.parentCode && item.useYn)) {
      showError("미사용 부서는 상위 부서로 선택할 수 없습니다.");
      return;
    }
    const destination = !target ? "최상위" : placement === "inside"
      ? `${target.deptName} 하위`
      : `${target.deptName} ${placement === "before" ? "앞" : "뒤"}`;
    setPendingMove({ deptCode, position, label: `${source.deptName} → ${destination}` });
  }, [canDrag, parentByCode, records, showError]);

  const loadDepartments = useCallback(async (criteria: DepartmentFilters, preferredDeptCode?: string | null) => {
      if (!canRead) return;
      setLoading(true);
      try {
        const params: DepartmentSearchParams = {
          keyword: criteria.keyword.trim() || undefined,
          useYn: toBooleanFilter(criteria.useYn),
        };

        const filtered = Boolean(params.keyword || params.useYn !== null);
        const [data, matches] = await Promise.all([
          listDepartments(),
          filtered ? listDepartments(params) : Promise.resolve(null),
        ]);
        const sorted = [...data].sort(compareDepartments);

        setRecords(sorted);
        const parents = new Map(sorted.map((item) => [item.deptCode, item.parentDeptCode]));
        const ancestors = matches?.flatMap((item) => collectAncestorCodes(item.deptCode, parents)) ?? [];
        setVisibleCodes(matches ? new Set([...matches.map((item) => item.deptCode), ...ancestors]) : null);

        const selectable = matches ?? sorted;
        const nextSelected = selectable.find((item) => item.deptCode === preferredDeptCode) ?? selectable[0];
        if (preferredDeptCode && nextSelected && !matches) {
          const openCodes = new Set(collectAncestorCodes(nextSelected.deptCode, parents));
          setCollapsedDeptCodes((current) => current.filter((code) => !openCodes.has(code)));
        } else {
          setCollapsedDeptCodes([]);
        }
        if (nextSelected) {
          setSelectedDeptCode(nextSelected.deptCode);
          setDraft(toFormState(nextSelected));
          setIsNewDepartment(false);
        } else {
          setSelectedDeptCode(null);
          setDraft(defaultForm());
          setIsNewDepartment(true);
        }
      } catch (error) {
        showError(error instanceof Error ? error.message : "부서 데이터를 불러오지 못했습니다.");
      } finally {
        setLoading(false);
      }
    },
    [canRead, showError],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadDepartments(initialFilters);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadDepartments]);

  const handleSelect = useCallback(async (deptCode: string) => {
    try {
      const record = await getDepartment(deptCode);
      setSelectedDeptCode(record.deptCode);
      setDraft(toFormState(record));
      setIsNewDepartment(false);
    } catch (error) {
      showError(error instanceof Error ? error.message : "부서 상세 정보를 불러오지 못했습니다.");
    }
  }, [showError]);

  const handleNewDepartment = () => {
    setSelectedDeptCode(null);
    setDraft(defaultForm());
    setIsNewDepartment(true);
  };

  const handleMove = async () => {
    if (!pendingMove || !canDrag) return;
    setSaving(true);
    try {
      await moveDepartment.mutateAsync(pendingMove);
      await loadDepartments(appliedFilters, pendingMove.deptCode);
      showSuccess("부서 위치가 변경되었습니다.");
    } catch (error) {
      showError(error instanceof Error ? error.message : "부서 위치를 변경하지 못했습니다.");
    } finally {
      setSaving(false);
      setPendingMove(null);
    }
  };

  const handleSearch = (keyword: string) => {
    const nextFilters = { ...filters, keyword };
    setFilters(nextFilters);
    setAppliedFilters(nextFilters);
    void loadDepartments(nextFilters, selectedDeptCode);
  };

  const handleSave = async () => {
    setConfirmSave(false);
    if (!draft.deptCode.trim() || !draft.deptName.trim()) {
      showError("부서코드와 부서명은 필수입니다.");
      return;
    }

    setSaving(true);
    try {
      const request = buildRequest(draft);
      const saved = isNewDepartment
        ? await createDepartment(request)
        : await updateDepartment(draft.deptCode, request);

      await loadDepartments(appliedFilters, saved.deptCode);
      await invalidateDepartmentReferences();
      showSuccess("부서 정보가 저장되었습니다.");
    } catch (error) {
      showError(error instanceof Error ? error.message : "부서 정보를 저장하지 못했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const organizationTree = useMemo(() => (
    <DepartmentOrganizationTree
      nodes={departmentTree}
      positions={departmentPositions}
      selectedCode={selectedDeptCode}
      collapsedCodes={collapsedDeptCodeSet}
      loading={loading}
      canDrag={canDrag}
      onSelect={(code) => void handleSelect(code)}
      onToggle={handleToggleExpand}
      onSetCollapsed={setCollapsedDeptCodes}
      onMove={queueMove}
    />
  ), [canDrag, collapsedDeptCodeSet, departmentPositions, departmentTree, handleSelect, handleToggleExpand, loading, queueMove, selectedDeptCode]);

  return (
    <Box>
      <Box sx={{ mb: 3 }}>
        <Typography component="h1" variant="h4">
          부서 관리
        </Typography>
      </Box>

      <SearchPanel
        keyword={filters.keyword}
        onKeywordChange={(keyword) => setFilters((current) => ({ ...current, keyword }))}
        onSearch={handleSearch}
        onReset={() => {
          setFilters(initialFilters);
          setAppliedFilters(initialFilters);
          void loadDepartments(initialFilters, null);
        }}
        searchDisabled={!canRead}
      >
        <AutoCompleteField mode="select"
          label="사용 여부"
          onChange={(value) => setFilters((current) => ({ ...current, useYn: value || "All" }))}
          options={useYnOptions}
          placeholder="전체"
          placeholderDisabled={false}
          sx={{ ...standardFieldSx, minWidth: 120 }}
          value={filters.useYn}
        />
      </SearchPanel>

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 7fr) minmax(0, 5fr)" },
          alignItems: "start",
        }}
      >
        <Card sx={{ borderRadius: 2, minWidth: 0 }}>
          <CardContent>
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1.5 }}>
              <Box>
                <Typography sx={{ fontWeight: 800 }} variant="h6">
                  조직도
                </Typography>
                <Typography color="text.secondary" variant="body2">
                  총 {visibleCodes ? records.filter((item) => visibleCodes.has(item.deptCode)).length : records.length}건
                </Typography>
              </Box>
            </Box>
            {canUpdate && hasKeywordFilter && (
              <Typography variant="body2" color="text.secondary">
                검색어를 지우고 조회하면 부서를 드래그하여 이동할 수 있습니다.
              </Typography>
            )}
            {organizationTree}
          </CardContent>
        </Card>

        <Stack spacing={2}>
          <Card sx={{ borderRadius: 2, minWidth: 0 }}>
            <CardContent>
              <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}>
                <Box>
                  <Typography sx={{ fontWeight: 800 }} variant="h6">
                    부서 상세
                  </Typography>
                  <Typography color="text.secondary" variant="body2">
                    {selectedDepartment
                      ? selectedPath.join(" › ")
                      : isNewDepartment
                        ? "신규 부서를 입력하는 중입니다."
                        : "부서를 선택해 주세요."}
                  </Typography>
                </Box>
                <Stack direction="row" spacing={1} sx={{ ml: "auto" }}>
                  <Button disabled={!canCreate} onClick={handleNewDepartment} startIcon={<AddOutlinedIcon />} variant="outlined">
                    신규 부서 추가
                  </Button>
                  <Button onClick={() => isNewDepartment ? void handleSave() : setConfirmSave(true)} startIcon={<SaveOutlinedIcon />} variant="contained" disabled={!canSave || saving || loading}>
                    저장
                  </Button>
                </Stack>
              </Box>

              <Divider sx={{ my: 1.5 }} />

              <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" } }}>
                <TextField
                  fullWidth
                  label="부서코드"
                  onChange={(event) => setDraft((current) => ({ ...current, deptCode: event.target.value }))}
                  size="small"
                  sx={standardFieldSx}
                  value={draft.deptCode}
                  disabled={!isNewDepartment}
                />
                <TextField
                  fullWidth
                  label="부서명"
                  onChange={(event) => setDraft((current) => ({ ...current, deptName: event.target.value }))}
                  size="small"
                  sx={standardFieldSx}
                  value={draft.deptName}
                />
                <AutoCompleteField
                  label="상위 부서"
                  onChange={(value) => setDraft((current) => ({ ...current, parentDeptCode: value ?? "" }))}
                  options={parentOptions}
                  placeholder="최상위"
                  placeholderDisabled={false}
                  sx={standardFieldSx}
                  value={draft.parentDeptCode}
                />
                <TextField
                  fullWidth
                  label="정렬 순서"
                  onChange={(event) => setDraft((current) => ({ ...current, sortSeq: event.target.value }))}
                  size="small"
                  sx={standardFieldSx}
                  value={draft.sortSeq}
                />
                <Box sx={{ display: "flex", alignItems: "center", minHeight: 40 }}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={draft.useYn}
                        onChange={(_, checked) => setDraft((current) => ({ ...current, useYn: checked }))}
                      />
                    }
                    label={draft.useYn ? "사용" : "미사용"}
                  />
                </Box>
              </Box>
            </CardContent>
          </Card>

        </Stack>
      </Box>

      {pendingMove && (
        <ConfirmActionDialog
          open
          title="부서 이동"
          message="선택한 위치로 부서를 이동합니다. 하위 부서도 함께 이동합니다."
          targetLabel={pendingMove.label}
          loading={saving}
          confirmDisabled={!canDrag}
          onClose={() => setPendingMove(null)}
          onConfirm={() => void handleMove()}
        />
      )}
      {confirmSave && (
        <ConfirmActionDialog
          open
          title="부서 정보 저장"
          message="수정한 부서 정보를 저장하시겠습니까?"
          confirmDisabled={!canSave || saving}
          onClose={() => setConfirmSave(false)}
          onConfirm={() => void handleSave()}
        />
      )}
    </Box>
  );
}



