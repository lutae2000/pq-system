import { Chip } from "@mui/material";
import {
  getWorkOverlapContractStatus,
  type SuspensionDates,
  type WorkOverlapContractStatusDates,
} from "../workOverlapContractForm";

type Props = {
  contract: WorkOverlapContractStatusDates;
  referenceDate: string;
  latestSuspension?: SuspensionDates | null;
};

const statusPresentation = {
  stopped: { label: "중지", color: "warning" },
  completed: { label: "완료", color: "success" },
  progress: { label: "진행", color: "primary" },
} as const;

export function WorkOverlapContractStatusChip({ contract, referenceDate, latestSuspension }: Props) {
  const status = getWorkOverlapContractStatus(contract, referenceDate, latestSuspension);
  return <Chip size="small" variant="filled" {...statusPresentation[status]} />;
}
