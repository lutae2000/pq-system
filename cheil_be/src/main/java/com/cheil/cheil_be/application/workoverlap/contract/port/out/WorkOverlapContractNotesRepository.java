package com.cheil.cheil_be.application.workoverlap.contract.port.out;

import java.time.Instant;
import java.util.Optional;

import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContact;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapTeamComment;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface WorkOverlapContractNotesRepository {
    boolean contractExists(String contractNo);

    Page<WorkOverlapContact> findContacts(String contractNo, WorkOverlapContact.Group group, Pageable pageable);

    Optional<WorkOverlapContact> insertContact(String contractNo, WorkOverlapContact.Group group, WorkOverlapContact.Input input, String actor);

    Optional<WorkOverlapContact> updateContact(String contractNo, WorkOverlapContact.Group group, long id, WorkOverlapContact.Input input, String actor);

    boolean deleteContact(String contractNo, WorkOverlapContact.Group group, long id);

    Page<WorkOverlapTeamComment> findComments(String contractNo, Pageable pageable);

    Optional<WorkOverlapTeamComment> insertComment(String contractNo, WorkOverlapTeamComment.Input input, Instant commentedAt, String actor);

    Optional<WorkOverlapTeamComment> updateComment(String contractNo, long id, WorkOverlapTeamComment.Input input, String actor);

    Optional<String> findCommentCreator(String contractNo, long id);

    boolean deleteComment(String contractNo, long id);
}
