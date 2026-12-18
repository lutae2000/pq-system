export type NoticeCategory = "SY" | "BUSINESS";

export type NoticeRecord = {
  type: string;
  active: boolean;
  content: string;
  exposureEndAt: string;
  exposureStartAt: string;
  id: string;
  important: boolean;
  publishAt: string;
  title: string;
  targetPath?: string | null;
};
