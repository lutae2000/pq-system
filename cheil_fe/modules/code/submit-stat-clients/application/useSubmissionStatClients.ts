import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { bidNoticeQueryKeys } from "@/modules/pq/bid-notice/application/queryKeys";
import { listSubmissionStatClientOptions, listSubmissionStatClients, saveSubmissionStatClient, type SubmissionStatClientSearchParams } from "../api";
import type { SubmissionStatClient } from "../domain/models";
import { toClient, toClientOption, toClientRequest } from "./mapper";
import { submissionStatClientKeys } from "./queryKeys";

type SaveOptions = {
  canCreate: boolean;
  canUpdate: boolean;
  showError: (message: string) => void;
  showSuccess: (message: string) => void;
};

export function useSubmissionStatClients(params: SubmissionStatClientSearchParams, enabled: boolean, options: SaveOptions) {
  const queryClient = useQueryClient();
  const list = useQuery({
    queryKey: submissionStatClientKeys.page(params),
    queryFn: async () => {
      const data = await listSubmissionStatClients(params);
      return { clients: data.content.map(toClient), total: data.totalElements };
    },
    enabled,
    placeholderData: keepPreviousData,
  });

  const save = useMutation({
    mutationFn: async ({ client, isNew }: { client: SubmissionStatClient; isNew: boolean }) => {
      if (isNew ? !options.canCreate : !options.canUpdate) {
        throw new Error("발주처를 저장할 권한이 없습니다.");
      }
      const request = toClientRequest(client);
      await saveSubmissionStatClient(request, isNew);
      return toClient(request);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: submissionStatClientKeys.all }),
        queryClient.invalidateQueries({ queryKey: bidNoticeQueryKeys.submissionStatus }),
      ]);
      options.showSuccess("발주처를 저장했습니다.");
    },
    onError: (error) => options.showError(error.message),
  });

  return { list, save };
}

export function useSubmissionStatClientOptions(enabled: boolean) {
  return useQuery({
    queryKey: submissionStatClientKeys.options(),
    queryFn: async () => (await listSubmissionStatClientOptions()).map(toClientOption),
    enabled,
  });
}
