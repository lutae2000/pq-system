"use client";

import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import { useEffect, useState } from "react";

import { getCompanyAttachmentFile } from "./api";
import type { CompanyAttachment } from "./companyProfile.types";

const imageTypes = new Set(["image/jpeg", "image/png", "image/gif", "image/webp", "image/bmp"]);

export function CompanyAttachmentPreviewDialog({ attachment, onClose, onDownload }: {
  attachment: CompanyAttachment;
  onClose: () => void;
  onDownload: () => void;
}) {
  const [preview, setPreview] = useState<{ url: string; isImage: boolean }>();
  const [message, setMessage] = useState("파일을 불러오는 중입니다.");

  useEffect(() => {
    let active = true;
    let url: string | undefined;
    void getCompanyAttachmentFile(attachment.fileId).then((file) => {
      if (!active) return;
      const isImage = imageTypes.has(file.type);
      if (!isImage && file.type !== "application/pdf") {
        setMessage("이 파일 형식은 내려받아 확인해 주세요.");
        return;
      }
      url = URL.createObjectURL(file);
      setPreview({ url, isImage });
    }).catch(() => {
      if (active) setMessage("첨부파일을 불러오지 못했습니다.");
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [attachment.fileId]);

  return (
    <Dialog open fullWidth maxWidth="md" onClose={onClose}>
      <DialogTitle sx={{ overflowWrap: "anywhere" }}>{attachment.originalFilename}</DialogTitle>
      <DialogContent dividers>
        {preview?.isImage ? (
          <Box component="img" alt={attachment.originalFilename} src={preview.url} sx={{ display: "block", maxWidth: "100%", mx: "auto" }} />
        ) : preview ? (
          <Box component="iframe" title={attachment.originalFilename} src={preview.url} sx={{ border: 0, width: "100%", height: "65vh" }} />
        ) : (
          <Alert severity="info">{message}</Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onDownload}>다운로드</Button>
        <Button onClick={onClose}>닫기</Button>
      </DialogActions>
    </Dialog>
  );
}
