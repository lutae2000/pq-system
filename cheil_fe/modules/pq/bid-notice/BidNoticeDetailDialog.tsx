import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import OpenInNewOutlinedIcon from "@mui/icons-material/OpenInNewOutlined";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import {
  Autocomplete,
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { useEffect, useState, type ReactNode } from "react";
import { DateTimeInput } from "@/components/common/DateTimeInput";
import { DetailSectionCard } from "@/components/common/DetailSectionCard";
import { FileActionCard, type FileActionCardFileItem } from "@/components/common/FileActionCard";
import { standardFieldSx } from "@/components/common/FormControls";
import { AutoCompleteField } from "@/components/common/AutoCompleteField";
import { MoneyInputField } from "@/components/common/MoneyInputField";
import { formatMoney, parseDateInput, toCompactDate } from "@/modules/common/formatters";
import type { BidNoticeAttachmentState, BidNoticeRecord, AttachmentKey } from "@/modules/pq/bid-notice/bidNotice.types";
import type { G2bBidNoticeCandidateRow } from "@/modules/pq/g2b-bid-notice-candidates/domain/models";
import { ScheduleTable as G2bScheduleTable } from "@/modules/pq/g2b-bid-notice-candidates/presentation/G2bBidNoticeCandidateDetailDialog";
import { useTabQueryEnabled } from "@/components/layout/TabActivityContext";
import { useSubmissionStatClientOptions } from "@/modules/code/submit-stat-clients/application/useSubmissionStatClients";
import { useCommonCodeLevel2Options } from "@/modules/common/reference/useReferenceOptions";

type BidNoticeDetailDialogProps = {
  attachments?: BidNoticeAttachmentState;
  attachmentOwnerId?: number;
  changeSummary?: ReadonlyArray<{ current: string; label: string; previous: string }>;
  clientSearchHint?: string;
  g2bBidNoticeNumber?: string;
  g2bBidNoticeUrl?: string;
  sourceAttachments?: ReadonlyArray<{ downloadUrl: string; fileName: string }>;
  onAttachmentDeleteRequest?: (key: AttachmentKey, fileName: string) => void;
  onAttachmentUpload?: (key: AttachmentKey, file: FileActionCardFileItem) => void;
  onClose: () => void;
  onDeleteRequest: () => void;
  onFieldChange: <K extends keyof BidNoticeRecord>(field: K, value: BidNoticeRecord[K]) => void;
  onSave: (record: BidNoticeRecord) => void;
  open: boolean;
  record: BidNoticeRecord;
  readOnly?: boolean;
  saveDisabled?: boolean;
  deleteDisabled?: boolean;
  deferChanges?: boolean;
  sourceNotice?: G2bBidNoticeCandidateRow;
};

const attachmentLabels: Record<AttachmentKey, string> = {
  announcement: "공고문",
  evaluation: "평가기준",
  guide: "작성안내서",
  specification: "과업지시서",
  submission: "제출자료",
};

const attachmentOrder: AttachmentKey[] = ["announcement", "evaluation", "guide", "specification", "submission"];

const scheduleGroups = [
  { title: "공고일자", withTime: false, fields: [{ name: "noticeDate", label: "공고일자" }] },
  { title: "PQ / 제안서 일정", withTime: true, fields: [
    { name: "pqRegistrationDate", label: "PQ 등록일자" },
    { name: "pqSubmissionDate", label: "PQ 제출일자" },
    { name: "tpSubmissionDate", label: "제안서 제출일자" },
  ] },
  { title: "입찰 일정", withTime: true, fields: [
    { name: "bidClosingDate", label: "협정서 제출 마감일" },
    { name: "bidDate", label: "입찰서 제출 마감일" },
    { name: "bidSubmissionDate", label: "개찰일" },
  ] },
  { title: "면접 일정", withTime: false, fields: [{ name: "interviewDate", label: "면접일자" }] },
] as const;

type ScheduleFieldName = (typeof scheduleGroups)[number]["fields"][number]["name"];

function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <Typography
      sx={{
        color: "text.secondary",
        fontSize: 13,
        fontWeight: 700,
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </Typography>
  );
}

function LabeledField({
  children,
  label,
  required = false,
}: {
  children: ReactNode;
  label: string;
  required?: boolean;
}) {
  return (
    <Box sx={{ display: "grid", gap: 0.75 }}>
      <FieldLabel>
        {label}
        {required && <Box component="span" aria-hidden="true" sx={{ color: "error.main", ml: 0.5 }}>*</Box>}
      </FieldLabel>
      {children}
    </Box>
  );
}

function TextInputField({
  disabled = false,
  error = false,
  label,
  multiline,
  onChange,
  rows,
  readOnly = false,
  required = false,
  value,
}: {
  disabled?: boolean;
  error?: boolean;
  label: string;
  multiline?: boolean;
  onChange: (value: string) => void;
  readOnly?: boolean;
  required?: boolean;
  rows?: number;
  value: string;
}) {
  return (
    <LabeledField label={label} required={required}>
      <TextField
        disabled={disabled}
        error={error}
        fullWidth
        multiline={multiline}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        rows={rows}
        size="small"
        sx={standardFieldSx}
        slotProps={{
          htmlInput: {
            "aria-label": label,
            readOnly,
          },
        }}
        value={value}
      />
    </LabeledField>
  );
}

function AttachmentCard({
  disabled = false,
  files,
  keyName,
  onDelete,
  onUpload,
  ownerId,
}: {
  disabled?: boolean;
  files: FileActionCardFileItem[];
  keyName: AttachmentKey;
  onDelete?: (fileName: string) => void;
  onUpload?: (file: FileActionCardFileItem) => void;
  ownerId?: number;
}) {
  const label = attachmentLabels[keyName];
  const uploadHint = ownerId ? "읽기 전용 첨부 자료" : "공고문 저장 후 파일을 업로드할 수 있습니다.";

  return (
    <FileActionCard
      attachmentTarget={ownerId ? { attachmentType: keyName, ownerId, ownerType: "BID_NOTICE" } : undefined}
      description={disabled ? uploadHint : `${label} 파일을 업로드하세요.`}
      files={files}
      multiple
      onDeleteFile={onDelete}
      onUploadComplete={onUpload}
      title={label}
      uploadDisabled={disabled}
      uploadLabel="자료 올리기"
    />
  );
}

function CategoryDivider({ title }: { title: string }) {
  return (
    <Box sx={{ alignItems: "center", display: "flex", gap: 1, mt: 0.5 }}>
      <Typography sx={{ color: "primary.main", fontSize: 12, fontWeight: 800, letterSpacing: 0.2, whiteSpace: "nowrap" }}>{title}</Typography>
      <Divider sx={{ flex: 1 }} />
    </Box>
  );
}

function CategoryBlock({ children, title }: { children: ReactNode; title: string }) {
  return (
    <Box sx={{ bgcolor: "rgba(25, 118, 210, 0.035)", border: "1px solid", borderColor: "rgba(25, 118, 210, 0.22)", borderLeft: "4px solid", borderLeftColor: "primary.main", borderRadius: 1, p: 1 }}>
      <Typography sx={{ color: "primary.main", fontSize: 11.5, fontWeight: 800, letterSpacing: 0.2, mb: 0.75 }}>{title}</Typography>
      <Stack spacing={1}>{children}</Stack>
    </Box>
  );
}

function SourceNoticeSummary({ notice }: { notice: G2bBidNoticeCandidateRow }) {
  const items = [
    ["공고명", notice.bidNtceNm],
    ["공고구분", notice.ntceKindNm],
    ["발주기관", notice.ntceInsttNm],
    ["용역구분", notice.srvceDivNm],
    ["추정금액", notice.asignBdgtAmt ? formatMoney(Number(notice.asignBdgtAmt.replaceAll(",", ""))) : ""],
    ["입찰방식", notice.bidMethdNm],
    ["계약방법", notice.cntrctCnclsMthdNm],
    ["공동수급방식", notice.cmmnSpldmdMethdNm],
    ["업종제한여부", notice.indstrytyLmtYn],
    ["공공조달 중분류", notice.pubPrcrmntMidClsfcNm],
    ["공공조달 분류", notice.pubPrcrmntClsfcNm],
    ["낙찰방법", notice.sucsfbidMthdNm],
    ["낙찰방법 적용기준", notice.sucsfbidMthdAppStd],
  ] as const;

  return (
    <Card sx={{ mb: 1.25, border: 1, borderColor: "info.light", bgcolor: "rgba(33, 150, 243, 0.045)" }} variant="outlined">
      <CardContent sx={{ p: 1.25, "&:last-child": { pb: 1.25 } }}>
        <Typography sx={{ color: "info.dark", fontSize: 13, fontWeight: 800, mb: 0.25 }}>나라장터 공고문 상세 확인</Typography>
        <Box sx={{ alignItems: "start", display: "grid", gap: 1.25, gridTemplateColumns: { xs: "1fr", xl: "minmax(0, 1.4fr) minmax(560px, 0.85fr)" } }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ color: "primary.main", fontSize: 12, fontWeight: 800, mb: 0.75 }}>기본 정보</Typography>
            <Box sx={{ display: "grid", gap: 0.5, gridTemplateColumns: { xs: "1fr", md: "repeat(4, minmax(0, 1fr))" } }}>
              {items.map(([label, value]) => (
                <Box
                  key={label}
                  sx={{
                    bgcolor: "background.paper",
                    border: 1,
                    borderColor: "divider",
                    borderRadius: 1,
                    gridColumn: { md: label === "공고명" ? "1 / -1" : "auto" },
                    minWidth: 0,
                    px: 0.75,
                    py: 0.5,
                  }}
                >
                  <Typography color="text.secondary" sx={{ fontSize: 12, fontWeight: 700, lineHeight: 1.3, mb: 0.25 }}>{label}</Typography>
                  <Typography sx={{ fontSize: 13, fontWeight: label === "공고명" ? 700 : 500, lineHeight: 1.4, minHeight: 18, overflowWrap: "anywhere" }}>{value || "-"}</Typography>
                </Box>
              ))}
            </Box>
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Box>
              <Typography sx={{ color: "primary.main", fontSize: 12, fontWeight: 800, mb: 0.75 }}>나라장터 일정 정보</Typography>
              <G2bScheduleTable record={notice} />
            </Box>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}

export function BidNoticeDetailDialog({
  attachments,
  attachmentOwnerId,
  changeSummary = [],
  clientSearchHint = "",
  g2bBidNoticeNumber = "",
  g2bBidNoticeUrl = "",
  onAttachmentDeleteRequest,
  onAttachmentUpload,
  onClose,
  onDeleteRequest,
  onFieldChange: onFieldChangeProp,
  onSave,
  open,
  record: initialRecord,
  readOnly = false,
  saveDisabled = false,
  deleteDisabled = false,
  deferChanges = false,
  sourceAttachments = [],
  sourceNotice,
}: BidNoticeDetailDialogProps) {
  const [localRecord, setLocalRecord] = useState(initialRecord);
  const [scheduleEdits, setScheduleEdits] = useState<Partial<Record<ScheduleFieldName, string>>>({});
  const finalParticipationOptions = useCommonCodeLevel2Options("YA", { useYn: "Y" }, { enabled: open });

  useEffect(() => {
    // 부모 draft는 저장 완료 후 갱신되므로, 저장 결과를 다이얼로그에 반영한다.
    // 입력 중에는 부모가 갱신되지 않아 전체 페이지 재렌더링을 피한다.
    if (deferChanges) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLocalRecord(initialRecord);
      setScheduleEdits({});
    }
  }, [deferChanges, initialRecord]);

  const record = deferChanges ? localRecord : initialRecord;
  const clientOptionsEnabled = useTabQueryEnabled(open);
  const clientOptions = useSubmissionStatClientOptions(clientOptionsEnabled);
  const selectedClient = clientOptions.data?.find((option) => option.code === record.submissionStatClientCode)
    ?? (record.submissionStatClientCode
      ? { code: record.submissionStatClientCode, clientName: "", enabled: false }
      : null);
  const selectableClients = clientOptions.data?.filter((option) => option.enabled || option.code === selectedClient?.code)
    ?? (selectedClient ? [selectedClient] : []);

  const onFieldChange = <K extends keyof BidNoticeRecord>(field: K, value: BidNoticeRecord[K]) => {
    if (deferChanges) {
      setLocalRecord((current) => ({ ...current, [field]: value }));
      return;
    }
    onFieldChangeProp(field, value);
  };

  const parsedSchedule: Partial<Record<ScheduleFieldName, string>> = {};
  for (const { fields, withTime } of scheduleGroups) {
    for (const { name } of fields) {
      const edit = scheduleEdits[name];
      if (edit === undefined) continue;
      const parsed = parseDateInput(edit, withTime ? "date-time" : "date");
      if (parsed !== null) parsedSchedule[name] = withTime ? parsed : toCompactDate(parsed);
    }
  }
  const invalidSchedule = Object.keys(parsedSchedule).length !== Object.keys(scheduleEdits).length;
  const missingProjectName = !readOnly && !record.projectName.trim();
  const missingProcurementMethod = !readOnly && !record.procurementMethod.trim();
  const requiresSubmissionStatClient = !readOnly && !record.seqNo;
  const missingSubmissionStatClient = requiresSubmissionStatClient && !record.submissionStatClientCode.trim();
  const cannotSave = readOnly || saveDisabled || invalidSchedule || missingProjectName || missingProcurementMethod || missingSubmissionStatClient;

  const handleSave = () => {
    if (!cannotSave) onSave({ ...record, ...parsedSchedule });
  };
  const participationOption = finalParticipationOptions.options.find((option) => option.value === record.finalParticipationStatus);
  const isAbsent = record.finalParticipationStatus === "N"
    || participationOption?.label.includes("\uBD88\uCC38") === true
    || Boolean(record.reasonOfAbsenceCode);
  const attachmentState = attachments ?? {
    announcement: [],
    evaluation: [],
    guide: [],
    specification: [],
    submission: [],
  };

  return (
    <Dialog
      fullWidth
      maxWidth={false}
      onClose={onClose}
      open={open}
      slotProps={{
        paper: {
          sx: {
            maxHeight: "92vh",
            maxWidth: "min(1680px, calc(100vw - 48px))",
            width: "min(1680px, calc(100vw - 48px))",
          },
        },
      }}
    >
      <DialogTitle
        sx={{
          alignItems: "center",
          display: "flex",
          justifyContent: "space-between",
          gap: 1,
          pr: 1,
        }}
      >
        <Typography sx={{ fontSize: 18, fontWeight: 800 }}>공고문 상세</Typography>
        <IconButton aria-label="닫기" onClick={onClose} size="small">
          <CloseOutlinedIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ bgcolor: "background.default", p: 1.5 }}>
        {sourceNotice ? <SourceNoticeSummary notice={sourceNotice} /> : null}
        {changeSummary.length > 0 ? (
          <Card sx={{ mb: 1.25, border: 1, borderColor: "warning.light", bgcolor: "rgba(255, 152, 0, 0.06)" }} variant="outlined">
            <CardContent sx={{ p: 1.25, "&:last-child": { pb: 1.25 } }}>
              <Typography sx={{ color: "warning.dark", fontSize: 13, fontWeight: 800, mb: 0.75 }}>변경사항</Typography>
              <Stack spacing={0.75}>
              {changeSummary.map((change) => (
                <Box key={change.label} sx={{ display: "grid", gap: 0.75, gridTemplateColumns: { md: "160px minmax(0, 1fr) minmax(0, 1fr)", xs: "1fr" } }}>
                  <Typography sx={{ fontSize: 12, fontWeight: 700 }}>{change.label}</Typography>
                  <Typography sx={{ bgcolor: "rgba(244, 67, 54, 0.08)", color: "error.dark", fontSize: 12, p: 0.5, whiteSpace: "pre-line", wordBreak: "break-word" }}>이전: {change.previous || "-"}</Typography>
                  <Typography sx={{ bgcolor: "rgba(33, 150, 243, 0.08)", color: "info.dark", fontSize: 12, p: 0.5, whiteSpace: "pre-line", wordBreak: "break-word" }}>현재: {change.current || "-"}</Typography>
                </Box>
              ))}
              </Stack>
            </CardContent>
          </Card>
        ) : null}
        <Stack spacing={1.25}>
          <Box
            sx={{
              display: "grid",
              gap: 1.25,
              gridTemplateColumns: { xs: "1fr", xl: "minmax(0, 1.5fr) minmax(240px, 0.5fr) minmax(400px, 0.95fr)" },
              alignItems: "start",
            }}
          >
          <DetailSectionCard title="기본 정보">
              <Stack spacing={1}>
                <Stack spacing={1}>
                  <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr", md: "120px minmax(0, 1fr)" } }}>
                    <TextInputField
                      disabled
                      label="관리번호"
                      onChange={() => undefined}
                      readOnly
                      value={record.bidNo}
                    />
                    <TextInputField
                      label="사업명"
                      error={missingProjectName}
                      onChange={(value) => onFieldChange("projectName", value)}
                      readOnly={readOnly}
                      required={!readOnly}
                      value={record.projectName}
                    />
                  </Box>

                  <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr", lg: "repeat(3, minmax(0, 1fr))" } }}>
                    <LabeledField label="수요기관">
                      <AutoCompleteField source={{ type: "client", searchOnInput: true, initialSearchKeyword: clientSearchHint }}
                        freeSolo
                        onChange={(value) => onFieldChange("client", value)}
                        placeholder="발주처명 또는 코드 검색"
                        readOnly={readOnly}
                        value={record.client}
                        valueLabel={record.orderClientName}
                      />
                    </LabeledField>
                    <AutoCompleteField source={{ type: "common-code-level2", level1Code: "MB" }} labelPlacement="top" enabled={open}
                      label="입찰구분"
                      onChange={(value) => onFieldChange("bidType", value)}
                      readOnly={readOnly}
                      value={record.bidType}
                    />
                    <AutoCompleteField source={{ type: "common-code-level2", level1Code: "ZA" }} labelPlacement="top" enabled={open}
                      label="입찰방식"
                      onChange={(value) => onFieldChange("bidMethod", value)}
                      readOnly={readOnly}
                      value={record.bidMethod}
                    />
                  </Box>

                  <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr", lg: "repeat(3, minmax(0, 1fr))" } }}>
                    <LabeledField label="설계금액">
                      <MoneyInputField hideZero integerOnly onChange={(value) => onFieldChange("estimateAmount", value ?? 0)} placeholder="0" readOnly={readOnly} value={record.estimateAmount} />
                    </LabeledField>
                    <LabeledField label="발주방법" required={!readOnly}>
                      <AutoCompleteField
                        source={{ type: "common-code-level2", level1Code: "FA", sort: "level2Code" }}
                        disabled={readOnly}
                        enabled={open}
                        error={missingProcurementMethod}
                        onChange={(value) => onFieldChange("procurementMethod", value)}
                        readOnly={readOnly}
                        required={!readOnly}
                        value={record.procurementMethod}
                      />
                    </LabeledField>
                    <AutoCompleteField source={{ type: "common-code-level2", level1Code: "YA" }} labelPlacement="top" enabled={open}
                      label="최종참여 여부"
                      onChange={(value) => {
                        onFieldChange("finalParticipationStatus", value);
                        const nextOption = finalParticipationOptions.options.find((option) => option.value === value);
                        const nextIsAbsent = value === "N" || nextOption?.label.includes("\uBD88\uCC38") === true;
                        if (!nextIsAbsent) onFieldChange("reasonOfAbsenceCode", "");
                      }}
                      readOnly={readOnly}
                      value={record.finalParticipationStatus}
                    />
                  </Box>

                  {isAbsent ? (
                    <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr", lg: "repeat(3, minmax(0, 1fr))" } }}>
                      <AutoCompleteField source={{ type: "common-code-level2", level1Code: "T3" }} labelPlacement="top" enabled={open}
                        label="불참 사유"
                        onChange={(value) => onFieldChange("reasonOfAbsenceCode", value)}
                        readOnly={readOnly}
                        required
                        value={record.reasonOfAbsenceCode}
                      />
                    </Box>
                  ) : null}
                </Stack>

                <CategoryDivider title="사업 정보" />
                <Stack spacing={1}>
                  <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr", lg: "repeat(3, minmax(0, 1fr))" } }}>
                    <AutoCompleteField source={{ type: "common-code-level2", level1Code: "CA" }} labelPlacement="top" enabled={open}
                      label="사업구분"
                      onChange={(value) => onFieldChange("businessType", value)}
                      readOnly={readOnly}
                      value={record.businessType}
                    />
                    <AutoCompleteField source={{ type: "common-code-level2", level1Code: "DA" }} labelPlacement="top" enabled={open}
                      label="사업분야"
                      onChange={(value) => onFieldChange("businessField", value)}
                      readOnly={readOnly}
                      value={record.businessField}
                    />
                    <AutoCompleteField source={{ type: "common-code-level2", level1Code: "T2" }} labelPlacement="top" enabled={open}
                      label="사업범위"
                      onChange={(value) => onFieldChange("businessScope", value)}
                      readOnly={readOnly}
                      value={record.businessScope}
                    />
                  </Box>

                  <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr", lg: "repeat(3, minmax(0, 1fr))" } }}>
                    <TextInputField
                      label="대표업체"
                      onChange={(value) => onFieldChange("representativeVendor", value)}
                      readOnly={readOnly}
                      value={record.representativeVendor}
                    />
                    <AutoCompleteField source={{ type: "department" }} labelPlacement="top" enabled={open}
                      label="부서"
                      onChange={(value) => onFieldChange("department", value)}
                      readOnly={readOnly}
                      value={record.department}
                    />
                    <AutoCompleteField source={{ type: "user", params: { deptCode: "All", useYn: "Y" }, searchOnInput: true }}
                      enabled={open}
                      label="작성자"
                      labelPlacement="top"
                      onChange={(value) => onFieldChange("writerName", value)}
                      readOnly={readOnly}
                      value={record.writerName}
                      valueLabel={`사번 ${record.writerName}`}
                    />
                  </Box>
                </Stack>

                <Box
                  sx={{
                    display: "grid",
                    gap: 1,
                    gridTemplateColumns: { xs: "1fr", lg: "repeat(3, minmax(0, 1fr))" },
                  }}
                >
                  <LabeledField label="통계 발주처" required={requiresSubmissionStatClient}>
                    <Autocomplete
                      size="small"
                      options={selectableClients}
                      value={selectedClient}
                      readOnly={readOnly}
                      loading={clientOptions.isFetching}
                      loadingText="발주처를 불러오는 중입니다."
                      noOptionsText="선택할 발주처가 없습니다."
                      getOptionKey={(option) => option.code}
                      getOptionDisabled={(option) => !option.enabled}
                      getOptionLabel={(option) => option.clientName
                        ? `${option.clientName} (${option.code})${option.enabled ? "" : " · 미사용"}`
                        : option.code}
                      isOptionEqualToValue={(option, value) => option.code === value.code}
                      onChange={(_event, option) => onFieldChange("submissionStatClientCode", option?.code ?? "")}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          sx={standardFieldSx}
                          required={requiresSubmissionStatClient}
                          error={clientOptions.isError || missingSubmissionStatClient}
                          helperText={clientOptions.isError ? clientOptions.error.message : undefined}
                          slotProps={{
                            ...params.slotProps,
                            htmlInput: { ...params.slotProps.htmlInput, "aria-label": "제출현황 통계 발주처" },
                          }}
                        />
                      )}
                    />
                  </LabeledField>
                </Box>
                <TextInputField
                  label="비고"
                  multiline
                  onChange={(value) => onFieldChange("draftNote", value)}
                  readOnly={readOnly}
                  rows={4}
                  value={record.draftNote}
                />
              </Stack>
            </DetailSectionCard>

            <Stack spacing={1.25}>
              <DetailSectionCard title="심사 결과">
                <Box
                  sx={{
                    border: "1px solid",
                    borderColor: record.managerConfirmed ? "success.main" : "error.light",
                    borderRadius: 2,
                    bgcolor: record.managerConfirmed ? "rgba(46, 125, 50, 0.08)" : "rgba(0, 0, 0, 0)",
                    px: 1.5,
                    py: 1.25,
                    transition: "background-color 160ms ease, border-color 160ms ease",
                  }}
                >
                  <Box
                    sx={{
                      alignItems: "center",
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 1,
                    }}
                  >
                    <Typography
                      sx={{
                        color: record.managerConfirmed ? "success.dark" : "text.secondary",
                        fontSize: 26,
                        fontWeight: 900,
                        lineHeight: 1.1,
                        letterSpacing: 0,
                      }}
                    >
                      {record.managerConfirmed ? "낙찰" : "미낙찰"}
                    </Typography>
                    <Switch
                      checked={record.managerConfirmed}
                      color="success"
                      disabled={readOnly}
                      onChange={(event) => onFieldChange("managerConfirmed", event.target.checked)}
                      sx={{ m: 0 }}
                    />
                  </Box>
                </Box>
              </DetailSectionCard>

              <DetailSectionCard title="일정 정보">
                <Stack spacing={1}>
                  {scheduleGroups.map(({ fields, title, withTime }) => (
                    <CategoryBlock key={title} title={title}>
                      {fields.map(({ label, name }) => (
                        <DateTimeInput
                          key={name}
                          label={label}
                          mode={withTime ? "date-time" : "date"}
                          onChange={(value) => setScheduleEdits((current) => ({ ...current, [name]: value }))}
                          readOnly={readOnly}
                          showLabel={withTime}
                          value={scheduleEdits[name] ?? record[name]}
                        />
                      ))}
                    </CategoryBlock>
                  ))}
                </Stack>
              </DetailSectionCard>
            </Stack>

            <Stack spacing={1.25}>
              <DetailSectionCard title="첨부 자료">
                <Stack spacing={1}>
                  {sourceAttachments.length > 0 ? (
                    <Box sx={{ bgcolor: "rgba(25, 118, 210, 0.035)", border: "1px solid", borderColor: "rgba(25, 118, 210, 0.22)", borderRadius: 1, p: 1 }}>
                      <Typography sx={{ color: "primary.main", fontSize: 12, fontWeight: 800, mb: 0.75 }}>나라장터 원본 첨부파일</Typography>
                      <Stack spacing={0.75}>
                        {sourceAttachments.map((attachment, index) => (
                          <Card
                            key={`${attachment.fileName}-${index}`}
                            component="a"
                            href={attachment.downloadUrl || undefined}
                            rel="noreferrer"
                            target="_blank"
                            variant="outlined"
                            sx={{
                              "&:hover": attachment.downloadUrl ? { bgcolor: "action.hover", borderColor: "primary.main" } : undefined,
                              bgcolor: "background.paper",
                              borderColor: "divider",
                              borderRadius: 1.25,
                              color: "inherit",
                              display: "block",
                              opacity: attachment.downloadUrl ? 1 : 0.65,
                              textDecoration: "none",
                            }}
                          >
                            <CardContent sx={{ minWidth: 0, p: 1, "&:last-child": { pb: 1 } }}>
                              <Box sx={{ minWidth: 0 }}>
                                <Tooltip title={attachment.fileName} placement="top-start">
                                  <Typography noWrap sx={{ fontSize: 13, fontWeight: 600 }}>{attachment.fileName}</Typography>
                                </Tooltip>
                              </Box>
                            </CardContent>
                          </Card>
                        ))}
                      </Stack>
                    </Box>
                  ) : null}
                  {attachmentOrder.map((key) => (
                    <AttachmentCard
                      key={key}
                      files={attachmentState[key]}
                      keyName={key}
                      onDelete={onAttachmentDeleteRequest ? (fileName) => onAttachmentDeleteRequest(key, fileName) : undefined}
                      onUpload={onAttachmentUpload ? (file) => onAttachmentUpload(key, file) : undefined}
                      ownerId={(attachmentOwnerId ?? record.seqNo) || undefined}
                      disabled={readOnly || !record.seqNo}
                    />
                  ))}
                </Stack>
              </DetailSectionCard>
            </Stack>
          </Box>
        </Stack>
      </DialogContent>

      <DialogActions sx={{ justifyContent: "space-between", px: 2, py: 1.25 }}>
        <Button color="error" disabled={deleteDisabled} onClick={onDeleteRequest} startIcon={<DeleteOutlineOutlinedIcon />} sx={{ display: readOnly ? "none" : undefined }} variant="outlined">
          삭제
        </Button>
        <Box sx={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: 1, justifyContent: "flex-end" }}>
          {g2bBidNoticeNumber ? (
            <Typography color="text.secondary" noWrap sx={{ fontSize: 12 }}>
              나라장터 공고번호: {g2bBidNoticeNumber}
            </Typography>
          ) : null}
          {g2bBidNoticeUrl ? (
            <Button
              component="a"
              href={g2bBidNoticeUrl}
              rel="noreferrer"
              size="small"
              startIcon={<OpenInNewOutlinedIcon />}
              target="_blank"
              variant="outlined"
            >
              나라장터 공고 바로가기
            </Button>
          ) : null}
          <Button disabled={cannotSave} onClick={handleSave} startIcon={<SaveOutlinedIcon />} sx={{ display: readOnly ? "none" : undefined }} variant="contained">
            저장
          </Button>
        </Box>
      </DialogActions>
    </Dialog>
  );
}
