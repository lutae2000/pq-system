package com.cheil.cheil_be.application.file.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.cheil.cheil_be.application.file.model.FileAttachment;
import com.cheil.cheil_be.application.file.port.out.FileAttachmentQueryRepository;
import java.util.List;
import org.junit.jupiter.api.Test;

class FileAttachmentQueryServiceTest {
    @Test
    void preservesTheRepositoryOrderForTheRequestedOwner() {
        var repository = mock(FileAttachmentQueryRepository.class);
        var service = new FileAttachmentQueryService(repository);
        var first = new FileAttachment(1L, "CONTRACT", "C1", "DOCUMENT", "f1", "first.pdf",
                null, null, "/api/files/f1", 2, null, null);
        var second = new FileAttachment(2L, "CONTRACT", "C1", "DOCUMENT", "f2", "second.pdf",
                null, null, "/api/files/f2", 10, null, null);
        var unordered = new FileAttachment(3L, "CONTRACT", "C1", "DOCUMENT", "f3", "unordered.pdf",
                null, null, "/api/files/f3", null, null, null);
        when(repository.findByOwner("CONTRACT", "C1")).thenReturn(List.of(first, second, unordered));

        assertThat(service.list(" CONTRACT ", " C1 ")).containsExactly(first, second, unordered);
    }
}
