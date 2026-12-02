export const submissionStatClientKeys = {
  all: ["submission-stat-clients"] as const,
  page: (page: number, size: number) => [...submissionStatClientKeys.all, "page", page, size] as const,
  options: () => [...submissionStatClientKeys.all, "options"] as const,
};
