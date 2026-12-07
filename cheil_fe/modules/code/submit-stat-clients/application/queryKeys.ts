import type { SubmissionStatClientSearchParams } from "../api";

export const submissionStatClientKeys = {
  all: ["submission-stat-clients"] as const,
  page: (params: SubmissionStatClientSearchParams) => [...submissionStatClientKeys.all, "page", params] as const,
  options: () => [...submissionStatClientKeys.all, "options"] as const,
};
