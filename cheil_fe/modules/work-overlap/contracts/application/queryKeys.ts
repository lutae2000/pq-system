import type { WorkOverlapContactGroup } from "../api";

const root = ["work-overlap-contracts"] as const;
const contacts = (contractNo: string, group: WorkOverlapContactGroup) => [...root, "contacts", contractNo, group] as const;
const comments = (contractNo: string) => [...root, "team-comments", contractNo] as const;

export const workOverlapContractQueryKeys = {
  all: root,
  detail: (contractNo: string) => [...root, "detail", contractNo] as const,
  contacts,
  contactPage: (contractNo: string, group: WorkOverlapContactGroup, page: number, size: number) =>
    [...contacts(contractNo, group), page, size] as const,
  comments,
  commentPage: (contractNo: string, viewer: string, page: number, size: number) =>
    [...comments(contractNo), viewer, page, size] as const,
  remainingDays: (contractNo: string, serviceEnd: string, managementEnd: string) =>
    [...root, "remaining-days", contractNo, serviceEnd, managementEnd] as const,
  engineers: (contractNo: string) => [...root, "engineers", contractNo] as const,
  engineerHistories: (contractNo: string) =>
    [...root, "engineer-histories", contractNo] as const,
  suspensions: (contractNo: string) =>
    [...root, "suspensions", contractNo] as const,
  engineerCandidates: (keyword: string) =>
    [...root, "engineer-candidates", keyword] as const,
  engineersRoot: () => [...root, "engineers"] as const,
  list: (params: unknown) => [...root, "list", params] as const,
  summary: (params: unknown) => [...root, "summary", params] as const,
} as const;
