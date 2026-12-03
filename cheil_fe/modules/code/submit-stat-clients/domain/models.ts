export type SubmissionStatClient = {
  code: string;
  clientName: string;
  sortOrder: number;
  enabled: boolean;
  createdAt?: string | null;
  createdId?: string | null;
  lastChangedAt?: string | null;
  lastChangedId?: string | null;
};

export type SubmissionStatClientOption = Pick<SubmissionStatClient, "code" | "clientName" | "enabled">;
