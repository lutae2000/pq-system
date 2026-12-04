package com.cheil.cheil_be.application.workoverlap.contract;

import static com.cheil.cheil_be.application.common.exception.ApplicationException.forbidden;
import static com.cheil.cheil_be.application.common.exception.ApplicationException.notFound;
import static com.cheil.cheil_be.application.common.validation.InputValues.optionalText;
import static com.cheil.cheil_be.application.common.validation.InputValues.requiredPositive;
import static com.cheil.cheil_be.application.common.validation.InputValues.requiredText;
import static com.cheil.cheil_be.application.common.validation.InputValues.requireNonNull;

import java.time.Instant;

import com.cheil.cheil_be.application.common.port.out.AuthenticatedAccountPort;
import com.cheil.cheil_be.application.common.port.out.CurrentActorPort;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContact;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapTeamComment;
import com.cheil.cheil_be.application.workoverlap.contract.port.in.WorkOverlapContractNotesUseCase;
import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapContractNotesRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class WorkOverlapContractNotesService implements WorkOverlapContractNotesUseCase {
    private static final String CONTRACT_NOT_FOUND = "업무중복도 계약 정보를 찾을 수 없습니다.";
    private static final String CONTACT_NOT_FOUND = "담당자 정보를 찾을 수 없습니다.";
    private static final String COMMENT_NOT_FOUND = "팀 코멘트를 찾을 수 없습니다.";

    private final WorkOverlapContractNotesRepository repository;
    private final CurrentActorPort currentActor;
    private final AuthenticatedAccountPort authenticatedAccount;

    @Override
    public Page<WorkOverlapContact> listContacts(String contractNo, WorkOverlapContact.Group group, Pageable pageable) {
        return repository.findContacts(existingContract(contractNo), requireGroup(group), pageable);
    }

    @Override
    @Transactional
    public WorkOverlapContact createContact(String contractNo, WorkOverlapContact.Group group, WorkOverlapContact.Input input) {
        return repository.insertContact(contractNumber(contractNo), requireGroup(group), normalize(input), currentActor.currentActor())
                .orElseThrow(() -> notFound(CONTRACT_NOT_FOUND));
    }

    @Override
    @Transactional
    public WorkOverlapContact updateContact(String contractNo, WorkOverlapContact.Group group, long id, WorkOverlapContact.Input input) {
        return repository.updateContact(contractNumber(contractNo), requireGroup(group), requiredPositive(id, "담당자 번호"),
                        normalize(input), currentActor.currentActor())
                .orElseThrow(() -> notFound(CONTACT_NOT_FOUND));
    }

    @Override
    @Transactional
    public void deleteContact(String contractNo, WorkOverlapContact.Group group, long id) {
        if (!repository.deleteContact(contractNumber(contractNo), requireGroup(group), requiredPositive(id, "담당자 번호"))) {
            throw notFound(CONTACT_NOT_FOUND);
        }
    }

    @Override
    public Page<WorkOverlapTeamComment.View> listComments(String contractNo, Pageable pageable) {
        String employeeNo = authenticatedAccount.authenticatedEmployeeNo().orElse(null);
        return repository.findComments(existingContract(contractNo), pageable).map(comment -> toView(comment, employeeNo));
    }

    @Override
    @Transactional
    public WorkOverlapTeamComment.View createComment(String contractNo, WorkOverlapTeamComment.Input input, Instant commentedAt) {
        return repository.insertComment(contractNumber(contractNo), normalize(input),
                        requireNonNull(commentedAt, "코멘트 작성 일시는 필수입니다."), currentActor.currentActor())
                .map(comment -> toView(comment, authenticatedAccount.authenticatedEmployeeNo().orElse(null)))
                .orElseThrow(() -> notFound(CONTRACT_NOT_FOUND));
    }

    @Override
    @Transactional
    public WorkOverlapTeamComment.View updateComment(String contractNo, long id, WorkOverlapTeamComment.Input input) {
        String contract = contractNumber(contractNo);
        long commentId = requiredPositive(id, "코멘트 번호");
        String employeeNo = authenticatedAccount.authenticatedEmployeeNo()
                .orElseThrow(() -> forbidden("본인이 작성한 팀 코멘트만 수정할 수 있습니다."));
        String creator = repository.findCommentCreator(contract, commentId).orElseThrow(() -> notFound(COMMENT_NOT_FOUND));
        if (!employeeNo.equals(creator)) {
            throw forbidden("본인이 작성한 팀 코멘트만 수정할 수 있습니다.");
        }
        return repository.updateComment(contract, commentId, normalize(input), currentActor.currentActor())
                .map(comment -> toView(comment, employeeNo))
                .orElseThrow(() -> notFound(COMMENT_NOT_FOUND));
    }

    @Override
    @Transactional
    public void deleteComment(String contractNo, long id, boolean canDeleteOthers) {
        String contract = contractNumber(contractNo);
        long commentId = requiredPositive(id, "코멘트 번호");
        String employeeNo = authenticatedAccount.authenticatedEmployeeNo()
                .orElseThrow(() -> forbidden("팀 코멘트를 삭제할 권한이 없습니다."));
        if (!canDeleteOthers) {
            String creator = repository.findCommentCreator(contract, commentId).orElseThrow(() -> notFound(COMMENT_NOT_FOUND));
            if (!employeeNo.equals(creator)) {
                throw forbidden("팀 코멘트를 삭제할 권한이 없습니다.");
            }
        }
        if (!repository.deleteComment(contract, commentId)) {
            throw notFound(COMMENT_NOT_FOUND);
        }
    }

    private static WorkOverlapTeamComment.View toView(WorkOverlapTeamComment comment, String employeeNo) {
        return new WorkOverlapTeamComment.View(comment.id(), comment.author(), comment.comment(), comment.commentedAt(),
                employeeNo != null && employeeNo.equals(comment.createdId()));
    }

    private String existingContract(String contractNo) {
        String normalized = contractNumber(contractNo);
        if (!repository.contractExists(normalized)) {
            throw notFound(CONTRACT_NOT_FOUND);
        }
        return normalized;
    }

    private static String contractNumber(String contractNo) {
        return requiredText(contractNo, 8, "계약번호");
    }

    private static WorkOverlapContact.Group requireGroup(WorkOverlapContact.Group group) {
        return requireNonNull(group, "담당자 구분은 필수입니다.");
    }

    private static WorkOverlapContact.Input normalize(WorkOverlapContact.Input input) {
        requireNonNull(input, "담당자 정보는 필수입니다.");
        return new WorkOverlapContact.Input(
                optionalText(input.responsibility(), 100, "담당업무"),
                optionalText(input.department(), 100, "부서"),
                requiredText(input.name(), 100, "이름"),
                optionalText(input.phone(), 50, "전화번호"));
    }

    private static WorkOverlapTeamComment.Input normalize(WorkOverlapTeamComment.Input input) {
        requireNonNull(input, "팀 코멘트 정보는 필수입니다.");
        return new WorkOverlapTeamComment.Input(
                requiredText(input.author(), 100, "담당자"),
                requiredText(input.comment(), 4000, "코멘트"));
    }
}
