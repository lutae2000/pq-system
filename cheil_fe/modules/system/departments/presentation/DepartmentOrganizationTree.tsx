import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import ChevronRightOutlinedIcon from "@mui/icons-material/ChevronRightOutlined";
import DragIndicatorIcon from "@mui/icons-material/DragIndicator";
import ExpandMoreOutlinedIcon from "@mui/icons-material/ExpandMoreOutlined";
import { Box, Button, ButtonBase, Chip, IconButton, LinearProgress, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useMemo, useState, type DragEvent } from "react";
import type { DepartmentRecord } from "../api";
import { getDepartmentPlacementError, indexDepartmentTree, type DepartmentTreeNode, type DepartmentTreePosition, type DropPlacement } from "../domain/hierarchy";

type Props = {
  nodes: DepartmentTreeNode<DepartmentRecord>[];
  positions: ReadonlyMap<string, DepartmentTreePosition>;
  selectedCode: string | null;
  collapsedCodes: ReadonlySet<string>;
  loading: boolean;
  canDrag: boolean;
  onSelect: (code: string) => void;
  onToggle: (code: string) => void;
  onSetCollapsed: (codes: string[]) => void;
  onMove: (code: string, target?: DepartmentRecord, placement?: DropPlacement) => void;
};

const ROOT = Symbol("root");
const DRAG_TYPE = "application/x-cheil-department";
const childMargin = { xs: 1.25, sm: 2.5 };
const childPadding = 1.5;
const rowGap = 0.75;

function placementAt(event: DragEvent): DropPlacement {
  const row = event.currentTarget.getBoundingClientRect();
  const fraction = (event.clientY - row.top) / row.height;
  return fraction < 0.25 ? "before" : fraction > 0.75 ? "after" : "inside";
}

export function DepartmentOrganizationTree({
  nodes, positions, selectedCode, collapsedCodes, loading, canDrag, onSelect, onToggle, onSetCollapsed, onMove,
}: Props) {
  const branchCodes = useMemo(() => [...indexDepartmentTree(nodes)]
    .filter(([, position]) => position.height > 1).map(([code]) => code), [nodes]);
  const [dragged, setDragged] = useState<DepartmentRecord | null>(null);
  const [hovered, setHovered] = useState<{
    target: string | typeof ROOT;
    placement: DropPlacement;
    label: string;
    allowed: boolean;
  } | null>(null);

  function finishDrag() {
    setDragged(null);
    setHovered(null);
  }

  function getDrop(code: string, target: DepartmentRecord | undefined, placement: DropPlacement) {
    const source = positions.get(code);
    const destination = target && positions.get(target.deptCode);
    if (!source || (target && !destination)) return { allowed: false, label: "이동할 위치를 찾을 수 없습니다." };
    const error = getDepartmentPlacementError(code, source.height, destination, placement);
    if (error) return { allowed: false, label: error };
    const label = target
      ? `${target.deptName} ${placement === "inside" ? "하위로 이동" : placement === "before" ? "앞에 배치" : "뒤에 배치"}`
      : "최상위 부서로 이동";
    return { allowed: true, label };
  }

  function dropEvents(record?: DepartmentRecord) {
    const target = record?.deptCode ?? ROOT;
    return {
      onDragOver: (event: DragEvent) => {
        if (!canDrag || !dragged || !event.dataTransfer.types.includes(DRAG_TYPE)) return;
        event.preventDefault();
        const placement = record ? placementAt(event) : "inside";
        const result = getDrop(dragged.deptCode, record, placement);
        event.dataTransfer.dropEffect = result.allowed ? "move" : "none";
        setHovered((previous) => previous?.target === target && previous.placement === placement
          ? previous
          : { target, placement, ...result });
      },
      onDragLeave: (event: DragEvent) => {
        if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
        setHovered((previous) => previous?.target === target ? null : previous);
      },
      onDrop: (event: DragEvent) => {
        if (!event.dataTransfer.types.includes(DRAG_TYPE)) return;
        event.preventDefault();
        const code = event.dataTransfer.getData(DRAG_TYPE);
        const placement = record ? placementAt(event) : "inside";
        if (canDrag && dragged?.deptCode === code && getDrop(code, record, placement).allowed) {
          onMove(code, record, placement);
        }
        finishDrag();
      },
    };
  }

  function renderBranch({ record, children }: DepartmentTreeNode<DepartmentRecord>, treeDepth: number, isLastChild = false) {
    const code = record.deptCode;
    const level = record.deptLevel;
    const selected = selectedCode === code;
    const hasChildren = children.length > 0;
    const expanded = hasChildren && !collapsedCodes.has(code);
    const drop = hovered?.target === code ? hovered : null;
    const levelTone = level === 1 ? "primary" : level === 2 ? "secondary" : "warning";
    const missingAncestorLevels = treeDepth === 1 ? Math.max(0, level - 1) : 0;
    const hasParent = treeDepth > 1;

    return (
      <Box key={code} component="li" sx={(theme) => ({
        position: "relative",
        listStyle: "none",
        mt: hasParent ? 0 : rowGap,
        ml: {
          xs: missingAncestorLevels * (childMargin.xs + childPadding),
          sm: missingAncestorLevels * (childMargin.sm + childPadding),
        },
        "&::before": hasParent && !isLastChild ? {
          content: '""',
          position: "absolute",
          top: `calc(0px - ${theme.spacing(rowGap)})`,
          bottom: 0,
          left: `calc(0px - ${theme.spacing(childPadding)})`,
          borderLeft: 1,
          borderColor: alpha(theme.palette.text.secondary, 0.45),
          pointerEvents: "none",
        } : undefined,
      })}>
        <Box
          {...dropEvents(record)}
          sx={(theme) => ({
            position: "relative",
            display: "flex",
            alignItems: "center",
            minHeight: 45,
            gap: 0.5,
            px: 0.5,
            border: "1px solid",
            borderColor: drop ? (drop.allowed ? "primary.main" : "error.main") : selected ? "primary.main" : alpha(theme.palette[levelTone].main, 0.25),
            borderRadius: 1.5,
            bgcolor: selected || (drop?.allowed && drop.placement === "inside") ? "action.selected" : alpha(theme.palette[levelTone].main, 0.06),
            opacity: dragged?.deptCode === code && !drop ? 0.55 : 1,
            "&::before": hasParent ? {
              content: '""',
              position: "absolute",
              top: isLastChild ? `calc(-1px - ${theme.spacing(rowGap)})` : "50%",
              bottom: isLastChild ? "50%" : undefined,
              left: `calc(-1px - ${theme.spacing(childPadding)})`,
              width: `calc(1px + ${theme.spacing(childPadding)})`,
              borderBottom: 1,
              borderLeft: isLastChild ? 1 : undefined,
              borderBottomLeftRadius: isLastChild ? 0.75 : undefined,
              borderColor: alpha(theme.palette.text.secondary, 0.45),
              pointerEvents: "none",
            } : undefined,
            "&::after": drop?.allowed && drop.placement !== "inside" ? {
              content: '""', position: "absolute", insetInline: 0,
              [drop.placement === "before" ? "top" : "bottom"]: -2,
              height: 3, bgcolor: "primary.main", borderRadius: 1, pointerEvents: "none",
            } : undefined,
          })}
        >
          {canDrag && (
            <Box
              component="span"
              draggable
              title={`${record.deptName} 이동`}
              onDragStart={(event) => {
                event.dataTransfer.setData(DRAG_TYPE, code);
                event.dataTransfer.effectAllowed = "move";
                setDragged(record);
              }}
              onDragEnd={finishDrag}
              sx={{ display: "inline-flex", cursor: "grab", color: "text.secondary", flexShrink: 0 }}
            >
              <DragIndicatorIcon fontSize="small" />
            </Box>
          )}
          {hasChildren ? (
            <IconButton size="small" aria-expanded={expanded} aria-label={`${record.deptName} 하위 부서`} onClick={() => onToggle(code)}>
              {expanded ? <ExpandMoreOutlinedIcon fontSize="inherit" /> : <ChevronRightOutlinedIcon fontSize="inherit" />}
            </IconButton>
          ) : (
            <Box sx={{ width: 28, flexShrink: 0 }} />
          )}
          <ButtonBase
            onClick={() => onSelect(code)}
            aria-current={selected ? "true" : undefined}
            sx={{ flex: 1, minWidth: 0, textAlign: "left", justifyContent: "flex-start", gap: 1, py: 0.75, borderRadius: 1,
              "&.Mui-focusVisible": { outline: "2px solid", outlineColor: "primary.main" } }}
          >
            <Chip size="small" label={`${level}단계`} color={levelTone} variant={level === 1 ? "filled" : "outlined"} />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: selected || level === 1 ? 750 : 500, overflowWrap: "anywhere" }}>
                {record.deptName}
              </Typography>
              <Typography variant="caption" color="text.secondary">{code}</Typography>
            </Box>
          </ButtonBase>
          {missingAncestorLevels > 0 && <Chip size="small" variant="outlined" label="상위 부서 없음" sx={{ mr: 0.5 }} />}
          {!record.useYn && <Chip size="small" variant="outlined" label="미사용" sx={{ mr: 0.5 }} />}
        </Box>
        {expanded && (
          <Box component="ul" sx={{ m: 0, ml: childMargin, pl: childPadding, pt: rowGap, display: "grid", gap: rowGap }}>
            {children.map((child, index) => renderBranch(child, treeDepth + 1, index === children.length - 1))}
          </Box>
        )}
      </Box>
    );
  }

  return (
    <>
      <Stack direction="row" spacing={0.5} sx={{ justifyContent: "flex-end", mb: 0.5 }}>
        <Button size="small" onClick={() => onSetCollapsed([])} disabled={collapsedCodes.size === 0}>모두 펼치기</Button>
        <Button size="small" onClick={() => onSetCollapsed(branchCodes)} disabled={!branchCodes.some((code) => !collapsedCodes.has(code))}>
          모두 접기
        </Button>
      </Stack>
      {canDrag && (
        <Stack
          {...dropEvents()}
          direction="row"
          spacing={1}
          sx={{
            alignItems: "center", p: 1, mb: 1, borderRadius: 1.5, border: "1px dashed",
            borderColor: hovered?.target === ROOT ? "primary.main" : "divider",
            bgcolor: hovered?.target === ROOT ? "action.selected" : "background.default",
          }}
        >
          <AccountTreeOutlinedIcon color="primary" fontSize="small" />
          <Box>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>최상위로 이동</Typography>
            <Typography variant="caption" color="text.secondary">여기에 놓으면 1단계 부서가 됩니다.</Typography>
          </Box>
        </Stack>
      )}
      {loading && <LinearProgress aria-label="조직도 불러오는 중" />}
      {nodes.length ? (
        <Box component="ul" aria-label="부서 조직도" aria-busy={loading}
          sx={{ m: 0, p: "0 4px 8px 0", maxHeight: "clamp(340px, calc(100dvh - 360px), 720px)", overflow: "auto" }}>
          {nodes.map((node) => renderBranch(node, 1))}
        </Box>
      ) : !loading && (
        <Typography color="text.secondary" variant="body2" sx={{ py: 4, textAlign: "center" }}>조회된 부서가 없습니다.</Typography>
      )}
    </>
  );
}
