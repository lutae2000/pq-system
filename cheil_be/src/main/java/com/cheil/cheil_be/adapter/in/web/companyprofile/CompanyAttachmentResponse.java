package com.cheil.cheil_be.adapter.in.web.companyprofile;

import java.time.Instant;
import java.time.LocalDate;

import com.cheil.cheil_be.application.companyprofile.port.in.CompanyProfileUseCase;

public record CompanyAttachmentResponse(
        Long attachmentId,
        String attachmentType,
        Integer fiscalYear,
        LocalDate issuedOn,
        LocalDate validUntil,
        String fileId,
        String originalFilename,
        Instant createdAt,
        String createdId,
        String grade
) {

    public static CompanyAttachmentResponse from(CompanyProfileUseCase.Attachment entity) {
        return new CompanyAttachmentResponse(
                entity.attachmentId(), entity.attachmentType(), entity.fiscalYear(),
                entity.issuedOn(), entity.validUntil(), entity.fileId(), entity.originalFilename(),
                entity.createdAt(), entity.createdId(), entity.grade()
        );
    }
}
