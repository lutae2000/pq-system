package com.cheil.cheil_be.application.file.model;

import java.time.Instant;

public record FileAttachment(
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
}
