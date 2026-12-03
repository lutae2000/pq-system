import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import { Box, Button, FormControlLabel, Stack, Switch, TextField, Typography } from "@mui/material";
import { useState } from "react";
import { ConfirmActionDialog } from "@/components/common/ConfirmActionDialog";
import { DetailSectionCard } from "@/components/common/DetailSectionCard";
import { AuditFields } from "@/components/common/AuditFields";
import { standardFieldSx } from "@/components/common/FormControls";
import type { SubmissionStatClient } from "../domain/models";

type Props = {
  client?: SubmissionStatClient;
  canCreate: boolean;
  canSave: boolean;
  creating: boolean;
  saving: boolean;
  onCreate: () => void;
  onSave: (client: SubmissionStatClient) => void;
};

export function SubmissionStatClientDetails({
  client, canCreate, canSave, creating, saving, onCreate, onSave,
}: Props) {
  const [code, setCode] = useState(client?.code ?? "");
  const [clientName, setClientName] = useState(client?.clientName ?? "");
  const [sortOrder, setSortOrder] = useState(String(client?.sortOrder ?? 0));
  const [enabled, setEnabled] = useState(client?.enabled ?? true);
  const [pendingUpdate, setPendingUpdate] = useState<SubmissionStatClient | null>(null);
  const sortNumber = Number(sortOrder);
  const invalidSortOrder = !/^\d+$/.test(sortOrder) || sortNumber > 2147483647;
  const readOnly = !canSave || saving;
  const hasSelection = Boolean(client) || creating;
  const valid = Boolean(code.trim() && clientName.trim()) && !invalidSortOrder;

  return (
    <Stack spacing={1.5}>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (!hasSelection || readOnly || !valid) return;

        const values = { code, clientName, sortOrder: sortNumber, enabled };
        if (creating) {
          onSave(values);
        } else {
          setPendingUpdate(values);
        }
      }}>
        <DetailSectionCard
          title={creating ? "발주처 등록" : "발주처 상세"}
          action={(
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", justifyContent: "flex-end", py: 0.5 }}>
              <Button
                disabled={!canCreate || saving || creating}
                onClick={onCreate}
                startIcon={<AddOutlinedIcon />}
                variant="outlined"
              >
                신규
              </Button>
              <Button
                disabled={!hasSelection || readOnly || !valid}
                startIcon={<SaveOutlinedIcon />}
                type="submit"
                variant="contained"
              >
                저장
              </Button>
            </Stack>
          )}
        >
          {hasSelection ? (
            <Box sx={{ p: 1, display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1.5, alignItems: "center" }}>
              <TextField
                label="코드"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                size="small"
                sx={standardFieldSx}
                required
                slotProps={{ htmlInput: { maxLength: 50, readOnly: Boolean(client) || readOnly } }}
              />
              <TextField
                label="발주처명"
                value={clientName}
                onChange={(event) => setClientName(event.target.value)}
                size="small"
                sx={standardFieldSx}
                required
                slotProps={{ htmlInput: { maxLength: 300, readOnly } }}
              />
              <TextField
                label="정렬순서"
                value={sortOrder}
                onChange={(event) => setSortOrder(event.target.value)}
                size="small"
                sx={standardFieldSx}
                required
                error={invalidSortOrder}
                helperText={invalidSortOrder ? "0 이상 2,147,483,647 이하의 정수를 입력해 주세요." : undefined}
                slotProps={{ htmlInput: { inputMode: "numeric", readOnly } }}
              />
              <FormControlLabel
                control={<Switch checked={enabled} disabled={readOnly} onChange={(_event, checked) => setEnabled(checked)} />}
                label="사용여부"
              />
            </Box>
          ) : (
            <Typography variant="body2" color="text.secondary" sx={{ p: 1 }}>
              상세를 볼 발주처를 선택해 주세요.
            </Typography>
          )}
        </DetailSectionCard>
      </form>
      {client && (
        <AuditFields
          createdAt={client.createdAt}
          createdBy={client.createdId}
          updatedAt={client.lastChangedAt}
          updatedBy={client.lastChangedId}
        />
      )}
      {pendingUpdate && (
        <ConfirmActionDialog
          open
          title="저장 확인"
          message="변경된 발주처 정보를 저장하시겠습니까?"
          targetLabel={`${pendingUpdate.code} / ${pendingUpdate.clientName.trim()}`}
          confirmLabel="저장"
          confirmDisabled={readOnly}
          onClose={() => setPendingUpdate(null)}
          onConfirm={() => {
            if (readOnly) return;
            setPendingUpdate(null);
            onSave(pendingUpdate);
          }}
        />
      )}
    </Stack>
  );
}
