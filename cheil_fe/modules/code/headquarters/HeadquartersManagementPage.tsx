"use client";

import { DateInput } from "@/components/common/DateTimeInput";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import UploadFileOutlinedIcon from "@mui/icons-material/UploadFileOutlined";
import {
  Box,
  Button,
  Card,
  CardContent,
  Alert,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import type { GridColDef } from "@mui/x-data-grid";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";

import { AuditFields } from "@/components/common/AuditFields";
import { EnterpriseDataGrid } from "@/components/common/EnterpriseDataGrid";
import { FileActionCard } from "@/components/common/FileActionCard";
import { KakaoPostcodeFields } from "@/components/common/KakaoPostcodeFields";
import { PageHeader } from "@/components/common/PageHeader";
import { useTabQueryEnabled } from "@/components/layout/TabActivityContext";
import { standardFieldSx } from "@/components/common/FormControls";
import { useCurrentMenuPermission } from "@/lib/permissions/useCurrentMenuPermission";
import { useAppSnackbar } from "@/lib/providers/AppSnackbarProvider";
import { toApiErrorMessage } from "@/lib/http/apiClient";
import { parseDateInput, todayLocalDate } from "@/modules/common/formatters";

import { CompanyAttachmentDeleteDialog } from "./CompanyAttachmentDeleteDialog";
import type { CompanyAttachmentDraft } from "./api";
import { downloadCompanyAttachment } from "./downloadCompanyAttachment";
import { useHeadquartersManagement, type PendingCompanyFile } from "@/modules/code/headquarters/application/useHeadquartersManagement";
import type {
  CompanyAttachment,
  CompanyAttachmentType,
  CompanyProfile,
} from "./companyProfile.types";

const CompanyAttachmentPreviewDialog = dynamic(() =>
  import("./CompanyAttachmentPreviewDialog").then((module) => module.CompanyAttachmentPreviewDialog),
);

const attachmentTypeLabels: Record<CompanyAttachmentType, string> = {
  FINANCIAL: "재정상태 건실도",
  BUSINESS_REGISTRATION: "사업자 등록증",
  LICENSE: "업 면허증",
  ETC: "기타 증빙",
};

const emptyProfile: CompanyProfile = {
  address: "",
  addressDetail: "",
  businessItem: "",
  businessRegistrationNo: "",
  businessType: "",
  companyName: "",
  corporateRegistrationNo: "",
  establishedOn: "",
  faxNo: "",
  homepageUrl: "",
  mainBusiness: "",
  memo: "",
  phoneNo: "",
  postalCode: "",
  profileId: 1,
  representativeName: "",
};

const emptyAttachmentDraft = (attachmentType: CompanyAttachmentType = "FINANCIAL"): CompanyAttachmentDraft => ({
  attachmentType,
  fiscalYear: attachmentType === "FINANCIAL" ? new Date().getFullYear() : null,
  grade: "",
  issuedOn: "",
  validUntil: "",
});

const fieldSx = standardFieldSx;

const actionButtonSx = {
  minHeight: 34,
  minWidth: 88,
  px: 1.5,
  whiteSpace: "nowrap",
} as const;

export function HeadquartersManagementPage() {
  const { canCreate, canDelete, canRead, canUpdate } = useCurrentMenuPermission();
  const tabQueryEnabled = useTabQueryEnabled(canRead);

  const [profileDraft, setProfileDraft] = useState<CompanyProfile>(emptyProfile);
  const [attachmentTab, setAttachmentTab] = useState<CompanyAttachmentType>("FINANCIAL");
  const [attachmentDialogOpen, setAttachmentDialogOpen] = useState(false);
  const [deleteAttachmentTarget, setDeleteAttachmentTarget] = useState<CompanyAttachment | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<CompanyAttachment | null>(null);
  const [attachmentDraft, setAttachmentDraft] = useState(() => emptyAttachmentDraft());
  const [attachmentFiles, setAttachmentFiles] = useState<PendingCompanyFile[]>([]);
  const [attachmentSearch, setAttachmentSearch] = useState("");
  const { showError, showSuccess } = useAppSnackbar();
  const { attachmentMutation, deleteAttachmentMutation, query: companyQuery, updateMutation } = useHeadquartersManagement({
    canCreate, canDelete, canRead, canUpdate, enabled: tabQueryEnabled,
    onAttachmentAdded: ({ saved, failed, error }) => {
      setAttachmentFiles(failed);
      if (saved) {
        setAttachmentTab(attachmentDraft.attachmentType);
        setAttachmentSearch("");
        showSuccess(`첨부파일 ${saved}개를 등록했습니다.`);
      }
      if (failed.length) {
        showError(`${failed.length}개 파일 등록 실패. ${toApiErrorMessage(error, "실패한 파일을 다시 등록해 주세요.")}`);
      } else {
        setAttachmentDialogOpen(false);
      }
    },
    onAttachmentDeleted: () => { setDeleteAttachmentTarget(null); showSuccess("첨부파일을 삭제했습니다."); },
    onError: (error, operation) => showError(toApiErrorMessage(error, operation === "profile" ? "회사 기초정보 저장에 실패했습니다." : operation === "upload" ? "첨부파일 등록에 실패했습니다." : "첨부파일 삭제에 실패했습니다.")),
    onProfileSaved: () => showSuccess("회사 기초정보를 저장했습니다."),
  });
  const detail = companyQuery.data;

  useEffect(() => {
    if (!detail?.profile) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setProfileDraft({ ...emptyProfile, ...detail.profile });
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [detail?.profile]);

  const attachments = useMemo(
    () => (detail?.attachments ?? []).filter((attachment) =>
      attachment.attachmentType === attachmentTab &&
      attachment.originalFilename.toLowerCase().includes(attachmentSearch.trim().toLowerCase())),
    [attachmentSearch, attachmentTab, detail?.attachments],
  );

  const isFinancial = attachmentDraft.attachmentType === "FINANCIAL";
  const uploadDisabled = !canCreate || attachmentMutation.isPending;
  const issuedOn = parseDateInput(attachmentDraft.issuedOn ?? "", "date");
  const validUntil = parseDateInput(attachmentDraft.validUntil ?? "", "date");
  const invalidDateRange = Boolean(issuedOn && validUntil && validUntil < issuedOn);
  const validFinancialFields = /^[1-9]\d{3}$/.test(String(attachmentDraft.fiscalYear ?? "")) &&
    issuedOn && validUntil && !invalidDateRange && attachmentDraft.grade?.trim();
  const attachmentFileLabels = attachmentFiles.map(({ file }, index) =>
    attachmentFiles.length > 1
      ? `${index + 1}. ${file.name}`
      : file.name,
  );

  const selectAttachmentFiles = (files: File[]) => {
    if (uploadDisabled || files.length === 0) return;
    setAttachmentFiles((current) => {
      if (isFinancial) return [{ file: files[0] }];
      const next = [...current];
      for (const file of files) {
        if (!next.some(({ file: item }) => item.name === file.name && item.size === file.size && item.lastModified === file.lastModified)) {
          next.push({ file });
        }
      }
      return next;
    });
  };

  const updateProfileField = <K extends keyof CompanyProfile>(key: K, value: CompanyProfile[K]) => {
    setProfileDraft((current) => ({ ...current, [key]: value }));
  };

  const handleAttachmentDownload = (attachment: CompanyAttachment) => {
    void downloadCompanyAttachment(attachment).catch((error: unknown) =>
      showError(toApiErrorMessage(error, "첨부파일을 다운로드하지 못했습니다.")),
    );
  };

  const attachmentColumns: GridColDef<CompanyAttachment>[] = [
    ...(attachmentTab === "FINANCIAL" ? [
      { field: "fiscalYear", headerName: "기준년도", width: 90 },
      { field: "issuedOn", headerName: "발급일", width: 110 },
      { field: "validUntil", headerName: "만료일", width: 110 },
      { field: "grade", headerName: "등급", width: 80 },
    ] : []),
    {
      field: "originalFilename", headerName: "파일명", minWidth: 180, flex: 1,
      renderCell: ({ row, tabIndex }) => (
        <Button fullWidth size="small" tabIndex={tabIndex} onClick={() => setPreviewAttachment(row)}
          sx={{ color: "inherit", justifyContent: "flex-start", textTransform: "none" }}>
          <Typography variant="inherit" noWrap title={row.originalFilename}>{row.originalFilename}</Typography>
        </Button>
      ),
    },
    {
      field: "download",
      headerName: "다운로드",
      width: 100,
      sortable: false,
      align: "center",
      headerAlign: "center",
      renderCell: (params) => (
        <Tooltip title="다운로드">
          <IconButton aria-label="다운로드" onClick={() => handleAttachmentDownload(params.row)} size="small">
            <FileDownloadOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ),
    },
    {
      field: "actions",
      headerName: "삭제",
      width: 80,
      sortable: false,
      renderCell: (params) => (
        <Tooltip title={canDelete ? "삭제" : "삭제 권한 없음"}>
          <IconButton
            color="inherit"
            disabled={!canDelete || deleteAttachmentMutation.isPending}
            onClick={() => {
              if (canDelete) {
                setDeleteAttachmentTarget(params.row);
              }
            }}
            size="small"
          >
            <DeleteOutlineOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  return (
    <Box>
      <PageHeader
        title="본사정보 관리"
      />

      {!canRead ? (
        <Alert severity="warning">본사정보를 조회할 권한이 없습니다.</Alert>
      ) : (
        <>
          <Box sx={{ alignItems: "stretch", display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", xl: "0.9fr 1.1fr" }, mb: 2 }}>
            <Card sx={{ minWidth: 0, height: "100%" }}>
              <CardContent sx={{ height: "100%" }}>
                <Box sx={{ alignItems: "center", display: "flex", justifyContent: "space-between", mb: 2 }}>
                  <Typography sx={{ borderLeft: "3px solid", borderColor: "primary.main", fontWeight: 800, pl: 1 }}>
                    기본정보
                  </Typography>
                  <Button
                    disabled={!canUpdate || updateMutation.isPending}
                    onClick={() => updateMutation.mutate(profileDraft)}
                    size="small"
                    startIcon={<SaveOutlinedIcon />}
                    sx={actionButtonSx}
                    variant="contained"
                  >
                    저장
                  </Button>
                </Box>
                <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" } }}>
                  <TextField disabled={!canUpdate} label="회사명" size="small" sx={fieldSx} value={profileDraft.companyName} onChange={(event) => updateProfileField("companyName", event.target.value)} />
                  <TextField disabled={!canUpdate} label="대표자명" size="small" sx={fieldSx} value={profileDraft.representativeName ?? ""} onChange={(event) => updateProfileField("representativeName", event.target.value)} />
                  <TextField disabled={!canUpdate} label="사업자등록번호" size="small" sx={fieldSx} value={profileDraft.businessRegistrationNo ?? ""} onChange={(event) => updateProfileField("businessRegistrationNo", event.target.value)} />
                  <TextField disabled={!canUpdate} label="법인등록번호" size="small" sx={fieldSx} value={profileDraft.corporateRegistrationNo ?? ""} onChange={(event) => updateProfileField("corporateRegistrationNo", event.target.value)} />
                  <DateInput fullWidth={false} disabled={!canUpdate} label="설립일" size="small" sx={fieldSx} value={profileDraft.establishedOn ?? ""} onChange={(value) => updateProfileField("establishedOn", value)} />
                  <TextField disabled={!canUpdate} label="전화번호" size="small" sx={fieldSx} value={profileDraft.phoneNo ?? ""} onChange={(event) => updateProfileField("phoneNo", event.target.value)} />
                  <TextField disabled={!canUpdate} label="팩스번호" size="small" sx={fieldSx} value={profileDraft.faxNo ?? ""} onChange={(event) => updateProfileField("faxNo", event.target.value)} />
                  <TextField disabled={!canUpdate} label="주요사업" size="small" sx={fieldSx} value={profileDraft.mainBusiness ?? ""} onChange={(event) => updateProfileField("mainBusiness", event.target.value)} />
                  <Box sx={{ gridColumn: { md: "1 / -1" } }}>
                    <KakaoPostcodeFields
                      address={profileDraft.address ?? ""}
                      addressDetail={profileDraft.addressDetail ?? ""}
                      disabled={!canUpdate}
                      postalCode={profileDraft.postalCode ?? ""}
                      onChange={(value) =>
                        setProfileDraft((current) => ({
                          ...current,
                          address: value.address,
                          addressDetail: value.addressDetail,
                          postalCode: value.postalCode,
                        }))
                      }
                    />
                  </Box>
                  <TextField disabled={!canUpdate} label="비고" multiline minRows={3} sx={{ gridColumn: { md: "1 / -1" }, ...fieldSx }} value={profileDraft.memo ?? ""} onChange={(event) => updateProfileField("memo", event.target.value)} />
                </Box>
                {detail?.profile && (
                  <AuditFields
                    createdAt={detail.profile.createdAt}
                    createdBy={detail.profile.createdId}
                    updatedAt={detail.profile.lastChangedAt}
                    updatedBy={detail.profile.lastChangedId}
                  />
                )}
              </CardContent>
            </Card>

            <Card sx={{ display: "flex", minWidth: 0 }}>
              <CardContent sx={{ display: "flex", flex: 1, flexDirection: "column", minWidth: 0 }}>
                <Box sx={{ alignItems: "center", display: "flex", justifyContent: "space-between", mb: 1 }}>
                  <Typography sx={{ borderLeft: "3px solid", borderColor: "primary.main", fontWeight: 800, pl: 1 }}>
                    회사자료 첨부
                  </Typography>
                  <Button
                    disabled={!canCreate}
                    onClick={() => {
                      setAttachmentDraft(emptyAttachmentDraft(attachmentTab));
                      setAttachmentFiles([]);
                      setAttachmentDialogOpen(true);
                    }}
                    size="small"
                    startIcon={<UploadFileOutlinedIcon />}
                    sx={actionButtonSx}
                    variant="outlined"
                  >
                    파일 등록
                  </Button>
                </Box>
                <Tabs value={attachmentTab} onChange={(_event, value) => setAttachmentTab(value)} sx={{ borderBottom: 1, borderColor: "divider", mb: 1.5 }}>
                  {Object.entries(attachmentTypeLabels).map(([value, label]) => (
                    <Tab key={value} label={label} value={value} />
                  ))}
                </Tabs>
                <TextField
                  label="파일명 검색"
                  size="small"
                  value={attachmentSearch}
                  onChange={(event) => setAttachmentSearch(event.target.value)}
                  sx={{ ...fieldSx, mb: 1.5, alignSelf: "flex-start" }}
                />
                <Box sx={{ flex: 1, minHeight: 440 }}>
                  <EnterpriseDataGrid
                    columns={attachmentColumns}
                    getRowId={(row) => row.attachmentId}
                    getRowClassName={({ row }) =>
                      row.attachmentType === "FINANCIAL" && row.validUntil && row.validUntil < todayLocalDate()
                        ? "expired-attachment"
                        : ""
                    }
                    hideFooterSelectedRowCount
                    loading={companyQuery.isLoading}
                    readOnly
                    rows={attachments}
                    showPageNumbers
                    wrapperMinHeight="100%"
                    sx={{
                      border: 0,
                      "& .expired-attachment": { bgcolor: "error.light", color: "error.contrastText" },
                      "& .expired-attachment:hover, & .expired-attachment.Mui-selected": { bgcolor: "error.main" },
                    }}
                  />
                </Box>
              </CardContent>
            </Card>
          </Box>

          <Dialog fullWidth maxWidth="sm" open={attachmentDialogOpen} onClose={() => {
            if (!attachmentMutation.isPending) setAttachmentDialogOpen(false);
          }}>
            <DialogTitle>회사자료 파일 등록</DialogTitle>
            <DialogContent>
              <Stack spacing={1.5} sx={{ pt: 1 }}>
                <TextField
                  disabled={uploadDisabled}
                  label="문서구분"
                  select
                  size="small"
                  value={attachmentDraft.attachmentType}
                  onChange={(event) => {
                    const nextType = event.target.value as CompanyAttachmentType;
                    setAttachmentDraft(emptyAttachmentDraft(nextType));
                    setAttachmentFiles([]);
                  }}
                >
                  {Object.entries(attachmentTypeLabels).map(([value, label]) => (
                    <MenuItem key={value} value={value}>
                      {label}
                    </MenuItem>
                  ))}
                </TextField>
                {isFinancial && (
                  <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" } }}>
                    <TextField required disabled={uploadDisabled} label="기준년도" size="small" type="number" value={attachmentDraft.fiscalYear ?? ""} onChange={(event) => setAttachmentDraft((current) => ({ ...current, fiscalYear: event.target.value ? Number(event.target.value) : null }))} />
                    <TextField required disabled={uploadDisabled} label="등급" size="small" slotProps={{ htmlInput: { maxLength: 50 } }} value={attachmentDraft.grade ?? ""} onChange={(event) => setAttachmentDraft((current) => ({ ...current, grade: event.target.value }))} />
                    <DateInput required disabled={uploadDisabled} label="발급일" size="small" value={attachmentDraft.issuedOn ?? ""} onChange={(value) => setAttachmentDraft((current) => ({ ...current, issuedOn: value }))} />
                    <DateInput required disabled={uploadDisabled} error={invalidDateRange} helperText={invalidDateRange ? "만료일은 발급일보다 빠를 수 없습니다." : undefined} label="만료일" size="small" value={attachmentDraft.validUntil ?? ""} onChange={(value) => setAttachmentDraft((current) => ({ ...current, validUntil: value }))} />
                  </Box>
                )}
                <Box
                  onDragOver={(event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = uploadDisabled ? "none" : "copy";
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    selectAttachmentFiles(Array.from(event.dataTransfer.files));
                  }}
                  sx={{ border: "1px dashed", borderColor: "divider", borderRadius: 1, p: 1 }}
                >
                  <FileActionCard
                    title="첨부파일 *"
                    description={isFinancial ? "파일 한 개를 선택하거나 여기에 놓으세요." : "여러 파일을 선택하거나 여기에 놓으세요."}
                    files={attachmentFileLabels}
                    multiple={!isFinancial}
                    uploadDisabled={uploadDisabled}
                    uploadLabel="파일 선택"
                    deleteDisabled={uploadDisabled}
                    onFilesSelected={selectAttachmentFiles}
                    onDeleteFile={(fileName) => {
                      const index = attachmentFileLabels.indexOf(fileName);
                      const target = attachmentFiles[index];
                      setAttachmentFiles((current) => current.filter((file) => file !== target));
                    }}
                  />
                </Box>
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button color="inherit" disabled={attachmentMutation.isPending} onClick={() => setAttachmentDialogOpen(false)}>
                취소
              </Button>
              <Button
                disabled={uploadDisabled || attachmentFiles.length === 0 || (isFinancial && !validFinancialFields)}
                onClick={() => attachmentMutation.mutate({
                  files: attachmentFiles,
                  request: {
                    ...attachmentDraft,
                    grade: isFinancial ? attachmentDraft.grade?.trim() : null,
                    issuedOn: isFinancial ? issuedOn : null,
                    validUntil: isFinancial ? validUntil : null,
                  },
                })}
                variant="contained"
              >
                등록
              </Button>
            </DialogActions>
          </Dialog>

          <CompanyAttachmentDeleteDialog
            canDelete={canDelete}
            isPending={deleteAttachmentMutation.isPending}
            onClose={() => setDeleteAttachmentTarget(null)}
            onConfirm={(attachmentId) => deleteAttachmentMutation.mutate(attachmentId)}
            target={deleteAttachmentTarget}
          />
          {previewAttachment && (
            <CompanyAttachmentPreviewDialog
              key={previewAttachment.attachmentId}
              attachment={previewAttachment}
              onClose={() => setPreviewAttachment(null)}
              onDownload={() => handleAttachmentDownload(previewAttachment)}
            />
          )}
        </>
      )}

    </Box>
  );
}
