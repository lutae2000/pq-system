"use client";

import { DateInput } from "@/components/common/DateTimeInput";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  InputAdornment,
  MenuItem,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useRef, type ReactNode } from "react";

import { standardFieldSx } from "@/components/common/FormControls";
import { AutoCompleteField } from "@/components/common/AutoCompleteField";
import { MoneyInputField } from "@/components/common/MoneyInputField";
import { toDateInputValue } from "@/modules/common/formatters";
import { useCommonCodeLevel2Options, useCommonCodeLevel3Options } from "@/modules/common/reference/useReferenceOptions";
import { CompanyPerformanceContractPeriodsGrid } from "@/modules/pq/company-performance/CompanyPerformanceContractPeriodsGrid";
import { CompanyPerformanceDetailTabs } from "@/modules/pq/company-performance/detail-tabs/CompanyPerformanceDetailTabs";
import { getCompanyPerformance, type CompanyPerformanceRecord } from "@/modules/pq/company-performance/api";

export type CompanyPerformanceCodeOption = {
  label: string;
  value: string;
};

type DetailDialogProps = {
  businessTypeOptions: CompanyPerformanceCodeOption[];
  clientKindOptions: CompanyPerformanceCodeOption[];
  jobFinishOptions: CompanyPerformanceCodeOption[];
  deleteDisabled: boolean;
  onClose: () => void;
  onDelete: (record: CompanyPerformanceRecord) => void;
  onFieldChange: <K extends keyof CompanyPerformanceRecord>(field: K, value: CompanyPerformanceRecord[K]) => void;
  onSave: (record: CompanyPerformanceRecord) => void;
  open: boolean;
  record: CompanyPerformanceRecord;
  saveDisabled: boolean;
  textInputVersion?: number;
  showDeleteButton?: boolean;
  showSaveButton?: boolean;
  readOnly?: boolean;
};

const text = (value: string | null | undefined) => value ?? "";

const toNullableNumber = (value: string) => {
  const normalized = value.replaceAll(",", "").trim();
  if (!normalized) {
    return null;
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
};

const toDivisionRateValue = (value: string) => {
  const normalized = value.replace(/\D/g, "");
  if (!normalized) {
    return null;
  }

  return Math.min(Number(normalized), 100);
};

const toContractDateValue = (value: string) => {
  const normalized = value.trim();
  return normalized ? normalized.replaceAll("-", "") : null;
};

const isStoppedStatus = (value: string | null | undefined) => text(value).trim().toUpperCase() === "N";
const showCodeLabel = process.env.NEXT_PUBLIC_APP_PROFILE !== "prod";

function Panel({ children, fillHeight = false, title }: { children: ReactNode; fillHeight?: boolean; title: string }) {
  return (
    <Box sx={{ bgcolor: "background.paper", border: "1px solid", borderColor: "divider", borderRadius: 1, display: fillHeight ? "flex" : undefined, flexDirection: fillHeight ? "column" : undefined, height: fillHeight ? "100%" : undefined, minWidth: 0, overflow: "hidden" }}>
      <Box sx={{ bgcolor: "#eef4fb", borderBottom: "1px solid", borderColor: "divider", px: 1.5, py: 1 }}>
        <Typography sx={{ color: "#0f172a", fontSize: 13, fontWeight: 800 }}>{title}</Typography>
      </Box>
      <Box sx={{ display: fillHeight ? "flex" : undefined, flex: fillHeight ? 1 : undefined, flexDirection: fillHeight ? "column" : undefined, minHeight: fillHeight ? 0 : undefined, p: 1.25 }}>{children}</Box>
    </Box>
  );
}

function Group({ children, title }: { children: ReactNode; title: string }) {
  return (
    <Box
      sx={{
        bgcolor: "#f8fafc",
        border: "1px solid",
        borderColor: "#dbe3ee",
        borderRadius: 1,
        display: "grid",
        gap: 0.75,
        p: 1,
      }}
    >
      <Box sx={{ alignItems: "center", display: "flex", gap: 1 }}>
        <Box sx={{ bgcolor: "#2563eb", borderRadius: 0.5, height: 14, width: 4 }} />
        <Typography sx={{ color: "#0f172a", fontSize: 13, fontWeight: 900 }}>{title}</Typography>
      </Box>
      <Box sx={{ display: "grid", gap: 0.75 }}>{children}</Box>
    </Box>
  );
}

function Field({ children, label }: { children: ReactNode; label: string }) {
  return (
    <Box sx={{ alignItems: "center", display: "grid", gap: 0.5, gridTemplateColumns: "82px minmax(0, 1fr)", minWidth: 0 }}>
      <Typography sx={{ color: "text.secondary", fontSize: 13, fontWeight: 700, textAlign: "right", whiteSpace: "nowrap" }}>{label}</Typography>
      {children}
    </Box>
  );
}

function CompactSwitch({
  checked,
  label,
  onChange,
  readOnly = false,
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
  readOnly?: boolean;
}) {
  return (
    <FormControlLabel
      control={<Switch checked={checked} disabled={readOnly} onChange={(_event, nextChecked) => onChange(nextChecked)} size="small" />}
      label={label}
      sx={{ m: 0, "& .MuiFormControlLabel-label": { color: "text.secondary", fontSize: 13, fontWeight: 700 } }}
    />
  );
}

export function CompanyPerformanceDetailDialog({
  businessTypeOptions,
  clientKindOptions,
  jobFinishOptions,
  deleteDisabled,
  onClose,
  onDelete,
  onFieldChange,
  onSave,
  open,
  record,
  readOnly = false,
  saveDisabled,
  showDeleteButton = true,
  showSaveButton = true,
  textInputVersion = 0,
}: DetailDialogProps) {
  const showStopDate = isStoppedStatus(record.jobFinishYn);
  const serviceTypeReferences = useCommonCodeLevel2Options("ST", { useYn: "Y" }, { enabled: open });
  const jobNameInput = useRef<HTMLInputElement>(null);
  const remarkInput = useRef<HTMLTextAreaElement>(null);
  const summaryInput = useRef<HTMLTextAreaElement>(null);
  const inputKey = `${record.seq}:${textInputVersion}`;

  // Read the text directly at submission so typing does not rerender the parent grid and detail tabs.
  const readEditedRecord = (): CompanyPerformanceRecord => ({
    ...record,
    jobName: jobNameInput.current?.value ?? record.jobName,
    remark: remarkInput.current?.value ?? record.remark,
    summary: summaryInput.current?.value ?? record.summary,
  });

  return (
    <Dialog
      fullWidth
      maxWidth={false}
      onClose={onClose}
      open={open}
      slotProps={{
        paper: {
          sx: {
            maxWidth: "min(1800px, calc(100vw - 48px))",
            width: "min(1800px, calc(100vw - 48px))",
          },
        },
      }}
    >
      <DialogTitle sx={{ alignItems: "center", display: "flex", gap: 2, justifyContent: "space-between", px: 2, py: 1.25 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: 18, fontWeight: 800 }}>회사 실적 상세</Typography>
        </Box>
        <IconButton onClick={onClose} size="small">
          <CloseOutlinedIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ bgcolor: "background.default", p: 1.5 }}>
        <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", lg: "minmax(620px, 1.25fr) minmax(360px, 0.75fr)" } }}>
          <Panel title="주요 정보">
            <Box sx={{ display: "grid", gap: 1.25 }}>
              <Group title="기본">
                <Box sx={{ display: "grid", gap: 0.75, gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) 180px" } }}>
                  <Field label="용역명">
                    <TextField
                      key={`${inputKey}:jobName:${text(record.jobName)}`}
                      defaultValue={text(record.jobName)}
                      disabled={readOnly}
                      inputRef={jobNameInput}
                      size="small"
                      slotProps={{ htmlInput: { "aria-label": "용역명" } }}
                      sx={standardFieldSx}
                    />
                  </Field>
                  <Field label="용역차수">
                    <TextField
                      disabled={readOnly}
                      onChange={(event) => onFieldChange("jobSeq", toNullableNumber(event.target.value))}
                      size="small"
                      slotProps={{ htmlInput: { max: 999, min: 0 } }}
                      sx={standardFieldSx}
                      type="number"
                      value={record.jobSeq ?? ""}
                    />
                  </Field>
                </Box>

                <Box
                  sx={{
                    display: "grid",
                    gap: 0.75,
                    gridTemplateColumns: {
                      xs: "1fr",
                      md: showStopDate ? "1.35fr 0.65fr 0.8fr" : "1.35fr 0.65fr",
                    },
                  }}
                >
                  <Field label="계약기간">
                    <Box sx={{ alignItems: "center", display: "grid", gap: 0.5, gridTemplateColumns: "1fr 10px 1fr" }}>
                      <DateInput fullWidth={false}
                        disabled={readOnly}
                        label="계약시작일"
                        showLabel={false}
                        onChange={(value) => onFieldChange("contractFromDate", toContractDateValue(value))}
                        size="small"
                        sx={standardFieldSx}
                        value={toDateInputValue(record.contractFromDate)}
                      />
                      <Typography color="text.secondary" sx={{ textAlign: "center" }}>
                        -
                      </Typography>
                      <DateInput fullWidth={false}
                        disabled={readOnly}
                        label="계약종료일"
                        showLabel={false}
                        onChange={(value) => onFieldChange("contractToDate", toContractDateValue(value))}
                        size="small"
                        sx={standardFieldSx}
                        value={toDateInputValue(record.contractToDate)}
                      />
                    </Box>
                  </Field>
                  <Field label="진행상태">
                    <AutoCompleteField mode="select" disabled={readOnly} onChange={(value) => onFieldChange("jobFinishYn", value)} options={jobFinishOptions} placeholderDisabled={false} showCode={showCodeLabel} value={text(record.jobFinishYn)} />
                  </Field>
                  {showStopDate ? (
                    <Field label="중지일">
                      <DateInput fullWidth={false}
                        disabled={readOnly}
                        label="공사중지일"
                        showLabel={false}
                        onChange={(value) => onFieldChange("stopDate", toContractDateValue(value))}
                        size="small"
                        sx={standardFieldSx}
                        value={toDateInputValue(record.stopDate)}
                      />
                    </Field>
                  ) : null}
                </Box>

                <Box sx={{ display: "grid", gap: 0.75, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
                  <Field label="자사/타사">
                    <TextField
                      disabled={readOnly}
                      onChange={(event) => onFieldChange("jobOwnYn", event.target.value === "Y")}
                      select
                      size="small"
                      sx={standardFieldSx}
                      value={record.jobOwnYn ? "Y" : "N"}
                    >
                      <MenuItem value="Y">자사</MenuItem>
                      <MenuItem value="N">타사</MenuItem>
                    </TextField>
                  </Field>
                  <Box sx={{ alignItems: "center", display: "flex", gap: 1.25, minHeight: 36 }}>
                    <CompactSwitch checked={record.generalManagementYn} label="총괄" onChange={(checked) => onFieldChange("generalManagementYn", checked)} readOnly={readOnly} />
                    <CompactSwitch checked={record.overseeYn} label="해외" onChange={(checked) => onFieldChange("overseeYn", checked)} readOnly={readOnly} />
                  </Box>
                </Box>

                <CompanyPerformanceContractPeriodsGrid readOnly={readOnly || !showSaveButton} record={record} />
              </Group>

              <Group title="분류">
                <Box sx={{ display: "grid", gap: 0.75, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
                  <Field label="사업유형">
                    <AutoCompleteField mode="select" disabled={readOnly} onChange={(value) => onFieldChange("businessType", value)} options={businessTypeOptions} placeholderDisabled={false} showCode={showCodeLabel} value={text(record.businessType)} />
                  </Field>
                  <Field label="용역구분">
                    <AutoCompleteField mode="select" disabled={readOnly} onChange={(value) => onFieldChange("jobType", value)} options={serviceTypeReferences.options} placeholderDisabled={false} showCode={showCodeLabel} value={text(record.jobType)} />
                  </Field>
                </Box>

                <Box sx={{ display: "grid", gap: 0.75, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
                  <Field label="발주처">
                    <TextField
                      disabled={readOnly}
                      onChange={(event) => onFieldChange("orderClient", event.target.value)}
                      placeholder="발주처명 입력"
                      size="small"
                      slotProps={{ htmlInput: { maxLength: 300 } }}
                      sx={standardFieldSx}
                      value={text(record.orderClient)}
                    />
                  </Field>
                  <Field label="발주처구분">
                    <AutoCompleteField mode="select" disabled={readOnly} onChange={(value) => onFieldChange("clientKind", value)} options={clientKindOptions} placeholderDisabled={false} showCode={showCodeLabel} value={text(record.clientKind)} />
                  </Field>
                </Box>
              </Group>

              <Group title="금액">
                <Box sx={{ display: "grid", gap: 0.75, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
                  <Field label="총계약금액">
                    <MoneyInputField disabled={readOnly} endAdornment="원" onChange={(value) => onFieldChange("contractAmt", value)} value={record.contractAmt} />
                  </Field>
                  <Field label="당사금액">
                    <MoneyInputField disabled={readOnly} endAdornment="원" onChange={(value) => onFieldChange("ownAmt", value)} value={record.ownAmt} />
                  </Field>
                </Box>

                <Box sx={{ display: "grid", gap: 0.75, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
                  <Field label="지분율">
                    <TextField
                      disabled={readOnly}
                      onChange={(event) => onFieldChange("divisionRate", toDivisionRateValue(event.target.value))}
                      size="small"
                      slotProps={{ htmlInput: { inputMode: "numeric", max: 100, min: 0 }, input: { endAdornment: <InputAdornment position="end">%</InputAdornment> } }}
                      sx={standardFieldSx}
                      value={record.divisionRate ?? ""}
                    />
                  </Field>
                  <Field label="공동도급비율">
                    <TextField disabled={readOnly} onChange={(event) => onFieldChange("jobRatio", event.target.value)} size="small" sx={standardFieldSx} value={text(record.jobRatio)} />
                  </Field>
                </Box>
              </Group>

              <Group title="기타">
                <Field label="비고">
                  <TextField
                    key={`${inputKey}:remark:${text(record.remark)}`}
                    defaultValue={text(record.remark)}
                    disabled={readOnly}
                    inputRef={remarkInput}
                    minRows={2}
                    multiline
                    slotProps={{ htmlInput: { "aria-label": "비고" } }}
                    sx={standardFieldSx}
                  />
                </Field>
              </Group>
            </Box>
          </Panel>

          <Panel fillHeight title="공사개요">
            <TextField
              key={`${inputKey}:summary:${text(record.summary)}`}
              defaultValue={text(record.summary)}
              disabled={readOnly}
              fullWidth
              inputRef={summaryInput}
              multiline
              slotProps={{ htmlInput: { "aria-label": "공사개요" } }}
              sx={{
                ...standardFieldSx,
                flex: 1,
                minHeight: 0,
                "& .MuiInputBase-root": {
                  alignItems: "flex-start",
                  height: "100%",
                },
                "& textarea": {
                  height: "100% !important",
                  overflowY: "auto !important",
                },
              }}
            />
          </Panel>
        </Box>

        <CompanyPerformanceDetailTabs key={record.seq || "new"} readOnly={readOnly || !showSaveButton} record={record} />
      </DialogContent>

      <DialogActions sx={{ p: 1.5 }}>
        <Button color="error" disabled={deleteDisabled} onClick={() => onDelete(readEditedRecord())} startIcon={<DeleteOutlineOutlinedIcon />} sx={{ display: showDeleteButton ? undefined : "none" }} variant="outlined">
          삭제
        </Button>
        <Box sx={{ flex: 1 }} />
        <Button onClick={onClose} variant="outlined">
          닫기
        </Button>
        <Button disabled={saveDisabled} onClick={() => onSave(readEditedRecord())} startIcon={<SaveOutlinedIcon />} sx={{ display: showSaveButton ? undefined : "none" }} variant="contained">
          저장
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export type CompanyPerformanceDetailPopupProps = {
  onClose: () => void;
  open: boolean;
  seq: number | null;
};

export function CompanyPerformanceDetailPopup({ onClose, open, seq }: CompanyPerformanceDetailPopupProps) {
  const performanceQuery = useQuery({
    queryKey: ["company-performance-detail", seq],
    queryFn: () => getCompanyPerformance(seq ?? 0),
    enabled: open && Boolean(seq),
    refetchOnMount: "always",
  });

  const businessTypeReferences = useCommonCodeLevel2Options("CA", undefined, { enabled: open });
  const jobFinishReferences = useCommonCodeLevel2Options("VA", undefined, { enabled: open });
  const clientKindReferences = useCommonCodeLevel3Options("PQ", "EA", { useYn: "Y" }, { enabled: open });

  const businessTypeOptions = useMemo<CompanyPerformanceCodeOption[]>(
    () => businessTypeReferences.options.map((option) => ({ label: option.label, value: option.value })),
    [businessTypeReferences.options],
  );
  const jobFinishOptions = useMemo<CompanyPerformanceCodeOption[]>(
    () => jobFinishReferences.options.map((option) => ({ label: option.label, value: option.value })),
    [jobFinishReferences.options],
  );
  const clientKindOptions = useMemo<CompanyPerformanceCodeOption[]>(
    () => clientKindReferences.options.map((option) => ({ label: option.label, value: option.value })),
    [clientKindReferences.options],
  );

  if (!open || !seq) {
    return null;
  }

  if (performanceQuery.data) {
    return (
      <CompanyPerformanceDetailDialog
        businessTypeOptions={businessTypeOptions}
        clientKindOptions={clientKindOptions}
        deleteDisabled
        jobFinishOptions={jobFinishOptions}
        onClose={onClose}
        onDelete={() => undefined}
        onFieldChange={() => undefined}
        onSave={() => undefined}
        open={open}
        readOnly
        record={performanceQuery.data}
        saveDisabled
        showDeleteButton={false}
        showSaveButton={false}
      />
    );
  }

  if (!performanceQuery.isError) {
    return null;
  }

  return (
    <Dialog fullWidth maxWidth="md" onClose={onClose} open={open}>
      <DialogTitle sx={{ alignItems: "center", display: "flex", gap: 2, justifyContent: "space-between" }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: 18, fontWeight: 800 }}>회사 실적 상세</Typography>
        </Box>
        <IconButton onClick={onClose} size="small">
          <CloseOutlinedIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ minHeight: 180 }}>
        <Alert severity="error">회사 실적 상세를 불러오지 못했습니다.</Alert>
      </DialogContent>
    </Dialog>
  );
}
