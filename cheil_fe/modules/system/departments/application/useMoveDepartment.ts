import { useMutation } from "@tanstack/react-query";
import { moveDepartment, type DepartmentPosition } from "../api";
import { useDepartmentReferenceInvalidation } from "./useDepartmentReferenceInvalidation";

export function useMoveDepartment() {
  const invalidateReferences = useDepartmentReferenceInvalidation();
  return useMutation({
    mutationFn: ({ deptCode, position }: { deptCode: string; position: DepartmentPosition }) =>
      moveDepartment(deptCode, position),
    onSuccess: () => invalidateReferences(),
  });
}
