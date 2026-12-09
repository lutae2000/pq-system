package com.cheil.cheil_be.adapter.in.web.companyprofile;

import java.time.LocalDate;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import com.cheil.cheil_be.application.companyprofile.port.in.CompanyProfileUseCase;

public record CompanyAttachmentRequest(
        @NotBlank String attachmentType,
        Integer fiscalYear,
        LocalDate issuedOn,
        LocalDate validUntil,
        @NotBlank String fileId,
        @NotBlank String originalFilename,
        @Size(max = 50) String grade
) {
    public CompanyProfileUseCase.AttachmentCommand toCommand() {
        return new CompanyProfileUseCase.AttachmentCommand(
                attachmentType, fiscalYear, issuedOn, validUntil, fileId, originalFilename, grade
        );
    }
}
