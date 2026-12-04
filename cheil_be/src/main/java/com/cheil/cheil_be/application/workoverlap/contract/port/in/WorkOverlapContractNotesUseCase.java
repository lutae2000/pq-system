package com.cheil.cheil_be.application.workoverlap.contract.port.in;

import java.time.Instant;

import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContact;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapTeamComment;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface WorkOverlapContractNotesUseCase {
    Page<WorkOverlapContact> listContacts(String contractNo, WorkOverlapContact.Group group, Pageable pageable);

    WorkOverlapContact createContact(String contractNo, WorkOverlapContact.Group group, WorkOverlapContact.Input input);

    WorkOverlapContact updateContact(String contractNo, WorkOverlapContact.Group group, long id, WorkOverlapContact.Input input);

    void deleteContact(String contractNo, WorkOverlapContact.Group group, long id);

    Page<WorkOverlapTeamComment.View> listComments(String contractNo, Pageable pageable);

    WorkOverlapTeamComment.View createComment(String contractNo, WorkOverlapTeamComment.Input input, Instant commentedAt);

    WorkOverlapTeamComment.View updateComment(String contractNo, long id, WorkOverlapTeamComment.Input input);

    void deleteComment(String contractNo, long id, boolean canDeleteOthers);
}
