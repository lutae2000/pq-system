"use client";

import { Alert, Box, Stack } from "@mui/material";
import { useState } from "react";
import { AutoCompleteField } from "@/components/common/AutoCompleteField";
import { PageHeader } from "@/components/common/PageHeader";
import { SearchPanel } from "@/components/common/SearchPanel";
import { useTabQueryEnabled } from "@/components/layout/TabActivityContext";
import { useCurrentMenuPermission } from "@/lib/permissions/useCurrentMenuPermission";
import { useAppSnackbar } from "@/lib/providers/AppSnackbarProvider";
import type { SubmissionStatClientSearchParams } from "./api";
import { useSubmissionStatClients } from "./application/useSubmissionStatClients";
import type { SubmissionStatClient } from "./domain/models";
import { SubmissionStatClientDetails } from "./presentation/SubmissionStatClientDetails";
import { SubmissionStatClientGrid } from "./presentation/SubmissionStatClientGrid";

const emptyClients: SubmissionStatClient[] = [];
type SearchFilters = Pick<SubmissionStatClientSearchParams, "keyword" | "enabled">;
const emptyFilters: SearchFilters = { keyword: "" };
const enabledOptions = [{ label: "사용", value: "true" }, { label: "미사용", value: "false" }];

export function SubmissionStatClientPage() {
  const { canRead, canCreate, canUpdate } = useCurrentMenuPermission();
  const { showError, showSuccess } = useAppSnackbar();
  const enabled = useTabQueryEnabled(canRead);
  const [pagination, setPagination] = useState({ page: 0, pageSize: 20 });
  const [draftFilters, setDraftFilters] = useState(emptyFilters);
  const [filters, setFilters] = useState(emptyFilters);
  const [selection, setSelection] = useState<{ client?: SubmissionStatClient } | null>(null);
  const { list, save } = useSubmissionStatClients({ ...filters, page: pagination.page, size: pagination.pageSize }, enabled, {
    canCreate, canUpdate, showError, showSuccess,
  });
  const selectedClient = selection?.client;
  const creating = selection !== null && !selectedClient;

  const applyFilters = (nextFilters: SearchFilters) => {
    if (save.isPending) return;
    setSelection(null);
    if (pagination.page === 0 && filters.keyword === nextFilters.keyword && filters.enabled === nextFilters.enabled) {
      void list.refetch();
      return;
    }
    setFilters(nextFilters);
    setPagination((current) => ({ ...current, page: 0 }));
  };

  return (
    <Box>
      <PageHeader title="제출현황 통계 기초정보" />
      {!canRead ? (
        <Alert severity="warning">조회 권한이 없습니다.</Alert>
      ) : (
        <Stack spacing={2}>
          <SearchPanel
            keyword={draftFilters.keyword}
            keywordLabel="통합검색"
            keywordPlaceholder="코드 또는 발주처명"
            localKeyword={false}
            onKeywordChange={(keyword) => setDraftFilters((current) => ({ ...current, keyword }))}
            onSearch={(keyword) => applyFilters({ ...draftFilters, keyword: keyword.trim() })}
            onReset={() => {
              if (save.isPending) return;
              setDraftFilters(emptyFilters);
              applyFilters(emptyFilters);
            }}
            searchDisabled={!canRead || save.isPending}
          >
            <AutoCompleteField
              includeAll
              label="사용 여부"
              mode="select"
              onChange={(value) => setDraftFilters((current) => ({ ...current, enabled: value === "All" ? undefined : value === "true" }))}
              options={enabledOptions}
              value={draftFilters.enabled === undefined ? "All" : String(draftFilters.enabled)}
            />
          </SearchPanel>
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
