export type DepartmentTreeNode<T extends { deptCode: string }> = {
  record: T;
  children: DepartmentTreeNode<T>[];
};

export type DropPlacement = "before" | "inside" | "after";

export type DepartmentTreePosition = { deptCode: string; level: number; height: number; ancestors: string[] };

const MAX_LEVEL = 3;

export function indexDepartmentTree(nodes: readonly DepartmentTreeNode<{ deptCode: string; deptLevel: number }>[]) {
  const positions = new Map<string, DepartmentTreePosition>();

  function visit(node: DepartmentTreeNode<{ deptCode: string; deptLevel: number }>, ancestors: string[]): number {
    const { deptCode, deptLevel } = node.record;
    const childAncestors = [...ancestors, deptCode];
    const height = 1 + Math.max(0, ...node.children.map((child) => visit(child, childAncestors)));
    positions.set(deptCode, { deptCode, level: deptLevel, height, ancestors });
    return height;
  }

  nodes.forEach((node) => visit(node, []));
  return positions;
}

export function getDepartmentPlacementError(
  deptCode: string,
  branchHeight: number,
  destination?: DepartmentTreePosition,
  placement: DropPlacement = "inside",
) {
  if (destination?.deptCode === deptCode || destination?.ancestors.includes(deptCode)) {
    return "자기 자신이나 하위 부서를 상위 부서로 지정할 수 없습니다.";
  }

  const level = destination ? destination.level + (placement === "inside" ? 1 : 0) : 1;
  if (level + branchHeight - 1 > MAX_LEVEL) {
    return "하위 부서를 포함해 최대 3단계까지 배치할 수 있습니다.";
  }

  return null;
}
