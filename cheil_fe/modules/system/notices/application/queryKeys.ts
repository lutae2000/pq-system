const root = ["system-notices"] as const;
const dashboard = [...root, "dashboard"] as const;

export const noticeQueryKeys = {
  all: root,
  dashboard: (loginId?: string) => loginId ? [...dashboard, loginId] as const : dashboard,
  list: () => [...root, "list"] as const,
} as const;
