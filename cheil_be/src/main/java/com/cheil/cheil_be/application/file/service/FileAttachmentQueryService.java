package com.cheil.cheil_be.application.file.service;

import com.cheil.cheil_be.application.common.validation.InputValues;
import com.cheil.cheil_be.application.file.model.FileAttachment;
import com.cheil.cheil_be.application.file.port.in.ListFileAttachmentsUseCase;
import com.cheil.cheil_be.application.file.port.out.FileAttachmentQueryRepository;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class FileAttachmentQueryService implements ListFileAttachmentsUseCase {
    private final FileAttachmentQueryRepository attachmentRepository;

    @Override
    @Transactional(readOnly = true)
    public List<FileAttachment> list(String ownerType, String ownerId) {
        return attachmentRepository.findByOwner(
                InputValues.requiredText(ownerType, "ownerType"),
                InputValues.requiredText(ownerId, "ownerId")
        );
    }
}
