package com.cheil.cheil_be.application.file.port.out;

import com.cheil.cheil_be.application.file.model.FileAttachment;
import java.util.List;

public interface FileAttachmentQueryRepository {
    List<FileAttachment> findByOwner(String ownerType, String ownerId);
}
