export type SubmissionStatClient = {
  code: string;
  clientName: string;
  sortOrder: number;
  enabled: boolean;
};

export type SubmissionStatClientOption = Pick<SubmissionStatClient, "code" | "clientName" | "enabled">;
