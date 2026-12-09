"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { createCompanyAttachment, deleteCompanyAttachment, getCompanyProfile, updateCompanyProfile, uploadFile, type CompanyAttachmentDraft } from "@/modules/code/headquarters/api";
import type { CompanyProfile, FileUploadResult } from "@/modules/code/headquarters/companyProfile.types";
import { headquartersQueryKeys } from "@/modules/code/headquarters/application/queryKeys";

export type PendingCompanyFile = { file: File; uploaded?: FileUploadResult };

export function useHeadquartersManagement({ canCreate, canDelete, canRead, canUpdate, enabled, onAttachmentAdded, onAttachmentDeleted, onError, onProfileSaved }: {
  canCreate: boolean; canDelete: boolean; canRead: boolean; canUpdate: boolean; enabled: boolean;
  onAttachmentAdded: (result: { saved: number; failed: PendingCompanyFile[]; error?: unknown }) => void;
  onAttachmentDeleted: () => void; onError: (error: unknown, operation: "profile" | "upload" | "delete") => void;
  onProfileSaved: () => void;
}) {
  const client = useQueryClient();
  const query = useQuery({ queryKey: headquartersQueryKeys.profile, queryFn: getCompanyProfile, enabled: canRead && enabled });
  const refresh = () => client.invalidateQueries({ queryKey: headquartersQueryKeys.profile });
  const updateMutation = useMutation({ mutationFn: (profile: CompanyProfile) => { if (!canUpdate) throw new Error("회사 정보 수정 권한이 없습니다."); return updateCompanyProfile(profile); }, onSuccess: async () => { onProfileSaved(); await refresh(); }, onError: (error) => onError(error, "profile") });
  const attachmentMutation = useMutation({
    mutationFn: async ({ files, request }: { files: PendingCompanyFile[]; request: CompanyAttachmentDraft }) => {
      if (!canCreate) throw new Error("첨부파일 등록 권한이 없습니다.");
      if (!files.length) throw new Error("업로드할 파일을 선택하세요.");
      const failed: PendingCompanyFile[] = [];
      let error: unknown;
      for (const pending of files) {
        let uploaded = pending.uploaded;
        try {
          uploaded ??= await uploadFile(pending.file);
          await createCompanyAttachment({
            ...request,
            fileId: uploaded.fileId,
            originalFilename: uploaded.originalFilename,
          });
        } catch (failure) {
          failed.push({ file: pending.file, uploaded });
          error ??= failure;
        }
      }
      return { saved: files.length - failed.length, failed, error };
    },
    onSuccess: async (result) => {
      onAttachmentAdded(result);
      if (result.saved) await refresh();
    },
    onError: (error) => onError(error, "upload"),
  });
  const deleteAttachmentMutation = useMutation({ mutationFn: (attachmentId: number) => { if (!canDelete) throw new Error("첨부파일 삭제 권한이 없습니다."); return deleteCompanyAttachment(attachmentId); }, onSuccess: async () => { onAttachmentDeleted(); await refresh(); }, onError: (error) => onError(error, "delete") });
  return { attachmentMutation, deleteAttachmentMutation, query, updateMutation };
}
