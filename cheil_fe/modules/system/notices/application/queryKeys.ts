const root = ["system-notices"] as const;

export const noticeQueryKeys = {
  all: root,
  dashboard: () => [...root, "dashboard"] as const,
  list: () => [...root, "list"] as const,
} as const;
