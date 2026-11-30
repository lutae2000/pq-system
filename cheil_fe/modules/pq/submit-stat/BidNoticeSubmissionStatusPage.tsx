"use client";

import { Alert, Box, Stack, Tab, Tabs } from "@mui/material";
import { useState } from "react";

import { PageHeader } from "@/components/common/PageHeader";
import { useTabQueryEnabled } from "@/components/layout/TabActivityContext";
import { useCurrentMenuPermission } from "@/lib/permissions/useCurrentMenuPermission";
import { ClientSubmissionStatusTab } from "./presentation/ClientSubmissionStatusTab";
import { PeriodSubmissionStatusTab } from "./presentation/PeriodSubmissionStatusTab";

export function BidNoticeSubmissionStatusPage() {
  const { canRead } = useCurrentMenuPermission();
  const enabled = useTabQueryEnabled(canRead);
  const [tab, setTab] = useState<"clients" | "period">("clients");

  return (
    <Box>
      <PageHeader title="부서별 PQ 제출 현황" />
      {canRead ? (
        <Stack spacing={2}>
          <Tabs aria-label="PQ 제출 현황" value={tab} onChange={(_event, value) => setTab(value)}>
            <Tab id="submission-clients-tab" aria-controls="submission-clients-panel" value="clients" label="발주처별 제출 현황" />
            <Tab id="submission-period-tab" aria-controls="submission-period-panel" value="period" label="동월 대비·연도별 누계" />
          </Tabs>
          <Box role="tabpanel" id="submission-clients-panel" aria-labelledby="submission-clients-tab" hidden={tab !== "clients"}>
            <ClientSubmissionStatusTab enabled={enabled && tab === "clients"} visible={tab === "clients"} />
          </Box>
          <Box role="tabpanel" id="submission-period-panel" aria-labelledby="submission-period-tab" hidden={tab !== "period"}>
            <PeriodSubmissionStatusTab enabled={enabled && tab === "period"} visible={tab === "period"} />
          </Box>
        </Stack>
      ) : <Alert severity="warning">조회 권한이 없습니다.</Alert>}
    </Box>
  );
}
