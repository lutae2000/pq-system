package com.cheil.cheil_be.application.file.port.in;

import com.cheil.cheil_be.application.file.model.FileAttachment;
import java.util.List;

public interface ListFileAttachmentsUseCase {
    List<FileAttachment> list(String ownerType, String ownerId);
}
