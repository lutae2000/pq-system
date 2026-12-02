import type { SubmissionStatClientDto, SubmissionStatClientOptionDto } from "../api";
import type { SubmissionStatClient, SubmissionStatClientOption } from "../domain/models";

export function toClient({ code, clientName, sortOrder, enabled }: SubmissionStatClientDto): SubmissionStatClient {
  return { code, clientName, sortOrder, enabled };
}

export function toClientOption({ code, clientName, enabled }: SubmissionStatClientOptionDto): SubmissionStatClientOption {
  return { code, clientName, enabled };
}

export function toClientRequest(client: SubmissionStatClient): SubmissionStatClientDto {
  return { ...client, code: client.code.trim(), clientName: client.clientName.trim() };
}
