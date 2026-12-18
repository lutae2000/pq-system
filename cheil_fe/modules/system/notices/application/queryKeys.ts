import type { NoticeCategory } from "@/modules/system/notices/notice.types";

const root = ["system-notices"] as const;
const dashboard = [...root, "dashboard"] as const;

export const noticeQueryKeys = {
  dashboard: (type: NoticeCategory, loginId?: string) =>
    loginId ? [...dashboard, type, loginId] as const : [...dashboard, type] as const,
  list: () => [...root, "list"] as const,
} as const;
