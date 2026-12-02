"use client";

import { Alert, Box, Stack } from "@mui/material";
import { useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { useTabQueryEnabled } from "@/components/layout/TabActivityContext";
import { useCurrentMenuPermission } from "@/lib/permissions/useCurrentMenuPermission";
import { useAppSnackbar } from "@/lib/providers/AppSnackbarProvider";
import { useSubmissionStatClients } from "./application/useSubmissionStatClients";
import type { SubmissionStatClient } from "./domain/models";
import { SubmissionStatClientDetails } from "./presentation/SubmissionStatClientDetails";
import { SubmissionStatClientGrid } from "./presentation/SubmissionStatClientGrid";

const emptyClients: SubmissionStatClient[] = [];

export function SubmissionStatClientPage() {
  const { canRead, canCreate, canUpdate } = useCurrentMenuPermission();
  const { showError, showSuccess } = useAppSnackbar();
  const enabled = useTabQueryEnabled(canRead);
  const [pagination, setPagination] = useState({ page: 0, pageSize: 20 });
  const [selection, setSelection] = useState<{ client?: SubmissionStatClient } | null>(null);
  const { list, save } = useSubmissionStatClients(pagination.page, pagination.pageSize, enabled, {
    canCreate, canUpdate, showError, showSuccess,
  });
  const selectedClient = selection?.client;
  const creating = selection !== null && !selectedClient;

  return (
    <Box>
      <PageHeader title="제출현황 통계 기초정보" />
      {!canRead ? (
        <Alert severity="warning">조회 권한이 없습니다.</Alert>
      ) : (
        <Stack spacing={2}>
          {list.isError && <Alert severity="error">{list.error.message}</Alert>}
          <Box
            sx={{
              display: "grid",
              gap: 2,
              alignItems: "start",
              gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 2fr) minmax(320px, 1fr)" },
            }}
          >
            <SubmissionStatClientGrid
              clients={list.data?.clients ?? emptyClients}
              total={list.data?.total ?? 0}
              loading={list.isFetching}
              pagination={pagination}
              selectedCode={selectedClient?.code}
              onPaginationChange={(model) => setPagination((current) => ({
                ...model,
                page: model.pageSize === current.pageSize ? model.page : 0,
              }))}
              onSelectClient={(client) => {
                if (!save.isPending && !list.isPlaceholderData) setSelection({ client });
              }}
            />
            <SubmissionStatClientDetails
              key={selectedClient ? `client:${selectedClient.code}` : creating ? "create" : "idle"}
              client={selectedClient}
              canCreate={canCreate}
              canSave={selectedClient ? canUpdate : canCreate}
              creating={creating}
              saving={save.isPending}
              onCreate={() => setSelection({})}
              onSave={(client) => save.mutate(
                { client, isNew: creating },
                { onSuccess: (saved) => setSelection({ client: saved }) },
              )}
            />
          </Box>
        </Stack>
      )}
    </Box>
  );
}
