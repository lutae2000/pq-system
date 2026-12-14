package com.cheil.cheil_be.adapter.in.web.file;

import java.time.Instant;

import com.cheil.cheil_be.adapter.out.persistence.file.AppFileAttachmentEntity;
import com.cheil.cheil_be.application.file.model.FileAttachment;

public record FileAttachmentResponse(
        Long attachmentId,
        String ownerType,
        String ownerId,
        String attachmentType,
        String fileId,
        String originalFilename,
        String contentType,
        Long fileSize,
        String downloadUrl,
        Integer displayOrder,
        Instant createdAt,
        String createdId
) {

    public static FileAttachmentResponse from(FileAttachment attachment) {
        return new FileAttachmentResponse(
                attachment.attachmentId(),
                attachment.ownerType(),
                attachment.ownerId(),
                attachment.attachmentType(),
                attachment.fileId(),
                attachment.originalFilename(),
                attachment.contentType(),
                attachment.fileSize(),
                attachment.downloadUrl(),
                attachment.displayOrder(),
                attachment.createdAt(),
                attachment.createdId()
        );
    }

    public static FileAttachmentResponse from(AppFileAttachmentEntity entity) {
        return new FileAttachmentResponse(
                entity.getAttachmentId(),
                entity.getOwnerType(),
                entity.getOwnerId(),
                entity.getAttachmentType(),
                entity.getFileId(),
                entity.getOriginalFilename(),
                entity.getContentType(),
                entity.getFileSize(),
                entity.getDownloadUrl(),
                entity.getDisplayOrder(),
                entity.getCreatedAt(),
                entity.getCreatedId()
        );
    }
}
