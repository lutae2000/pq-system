package com.cheil.cheil_be.application.workoverlap.contract;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Optional;

import com.cheil.cheil_be.application.common.exception.ApplicationException;
import com.cheil.cheil_be.application.common.exception.ApplicationErrorType;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContact;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapTeamComment;
import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapContractNotesRepository;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.util.List;

class WorkOverlapContractNotesServiceTest {
    private static final WorkOverlapContact.Group COMPANY = WorkOverlapContact.Group.COMPANY;

    private final WorkOverlapContractNotesRepository repository = mock(WorkOverlapContractNotesRepository.class);
    private final WorkOverlapContractNotesService service = new WorkOverlapContractNotesService(
            repository, () -> "E100", () -> Optional.of("E100"));

    @Test
    void savesNormalizedContactWithCurrentActor() {
        var saved = new WorkOverlapContact(7, "검토", null, "담당자", "010-0000-0000");
        when(repository.insertContact("ABC", COMPANY,
                new WorkOverlapContact.Input("검토", null, "담당자", "010-0000-0000"), "E100")).thenReturn(Optional.of(saved));

        assertThat(service.createContact(" ABC ", COMPANY,
                new WorkOverlapContact.Input(" 검토 ", " ", " 담당자 ", " 010-0000-0000 "))).isEqualTo(saved);
    }

    @Test
    void keepsAddedTimeSeparateFromCommentEdits() {
        var input = new WorkOverlapTeamComment.Input("담당자", "검토 완료");
        var addedAt = Instant.parse("2026-12-02T23:30:00Z");
        var saved = new WorkOverlapTeamComment(4, input.author(), input.comment(), addedAt, "E100");
        when(repository.insertComment("ABC", input, addedAt, "E100")).thenReturn(Optional.of(saved));
        when(repository.findCommentCreator("ABC", 4L)).thenReturn(Optional.of("E100"));
        when(repository.updateComment("ABC", 4L, input, "E100")).thenReturn(Optional.of(saved));

        assertThat(service.createComment("ABC", input, addedAt).commentedAt()).isEqualTo(addedAt);
        assertThat(service.updateComment("ABC", 4L, input).commentedAt()).isEqualTo(addedAt);
    }

    @Test
    void rejectsUpdatesFromAnotherEmployee() {
        var input = new WorkOverlapTeamComment.Input("담당자", "수정된 코멘트");
        when(repository.findCommentCreator("ABC", 4L)).thenReturn(Optional.of("E200"));

        assertThatThrownBy(() -> service.updateComment("ABC", 4L, input))
                .isInstanceOfSatisfying(ApplicationException.class,
                        exception -> assertThat(exception.errorType()).isEqualTo(ApplicationErrorType.FORBIDDEN));
        verify(repository, never()).updateComment("ABC", 4L, input, "E100");
    }

    @Test
    void exposesOwnershipBasedOnCreatorEvenWhenDisplayNamesMatch() {
        var pageable = PageRequest.of(0, 5);
        when(repository.contractExists("ABC")).thenReturn(true);
        when(repository.findComments("ABC", pageable)).thenReturn(new PageImpl<>(List.of(
                new WorkOverlapTeamComment(1, "동명이인", "첫째", Instant.EPOCH, "E100"),
                new WorkOverlapTeamComment(2, "동명이인", "둘째", Instant.EPOCH, "E200"))));

        assertThat(service.listComments("ABC", pageable).getContent())
                .extracting(WorkOverlapTeamComment.View::ownedByCurrentUser).containsExactly(true, false);
    }

    @Test
    void allowsOwnerAndMenuDeletePermissionButDeniesAnUnrelatedReader() {
        when(repository.findCommentCreator("ABC", 1)).thenReturn(Optional.of("E100"));
        when(repository.findCommentCreator("ABC", 2)).thenReturn(Optional.of("E200"));
        when(repository.deleteComment("ABC", 1)).thenReturn(true);
        when(repository.deleteComment("ABC", 2)).thenReturn(true);

        service.deleteComment("ABC", 1, false);
        assertThatThrownBy(() -> service.deleteComment("ABC", 2, false))
                .isInstanceOfSatisfying(ApplicationException.class,
                        exception -> assertThat(exception.errorType()).isEqualTo(ApplicationErrorType.FORBIDDEN));
        verify(repository, never()).deleteComment("ABC", 2);

        service.deleteComment("ABC", 2, true);
        verify(repository).deleteComment("ABC", 1);
        verify(repository).deleteComment("ABC", 2);
    }

    @Test
    void rejectsMissingRequiredFieldsBeforeCallingRepository() {
        assertThatThrownBy(() -> service.createContact("ABC", COMPANY, new WorkOverlapContact.Input(null, null, " ", null)))
                .isInstanceOf(ApplicationException.class).hasMessageContaining("이름");
        assertThatThrownBy(() -> service.createComment("ABC", new WorkOverlapTeamComment.Input("담당자", " "), Instant.EPOCH))
                .isInstanceOf(ApplicationException.class).hasMessageContaining("코멘트");
        verifyNoInteractions(repository);
    }
}
