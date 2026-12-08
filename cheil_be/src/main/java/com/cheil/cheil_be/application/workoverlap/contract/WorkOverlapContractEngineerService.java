package com.cheil.cheil_be.application.workoverlap.contract;

import static com.cheil.cheil_be.application.common.validation.InputValues.basicDate;
import static com.cheil.cheil_be.application.common.validation.InputValues.optionalText;
import static com.cheil.cheil_be.application.common.validation.InputValues.requiredText;
import static com.cheil.cheil_be.common.text.StringValues.trimToNull;

import com.cheil.cheil_be.application.common.port.out.CurrentActorPort;
import com.cheil.cheil_be.application.notice.port.in.BusinessNotificationUseCase;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContract;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineer;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineerCandidate;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineerChangeCommand;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineerCreateCommand;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineerHistory;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineerHistorySaveCommand;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineerParticipation;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineerSaveCommand;
import com.cheil.cheil_be.application.workoverlap.contract.port.in.WorkOverlapContractEngineerUseCase;
import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapContractEngineerRepository;
import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapContractRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

import com.cheil.cheil_be.application.common.exception.ApplicationException;

@Service
@RequiredArgsConstructor
public class WorkOverlapContractEngineerService implements WorkOverlapContractEngineerUseCase {

    private final WorkOverlapContractEngineerRepository repository;
    private final WorkOverlapContractRepository contracts;
    private final CurrentActorPort currentActorPort;
    private final BusinessNotificationUseCase notifications;

    @Transactional(readOnly = true)
    public List<WorkOverlapContractEngineerCandidate> findEngineerCandidates(
            String keyword,
            Integer limit
    ) {
        int pageSize = limit == null ? 30 : Math.max(1, Math.min(limit, 100));
        return repository.findCandidates(trimToNull(keyword), pageSize);
    }

    @Transactional(readOnly = true)
    public List<WorkOverlapContractEngineer> findByContractNo(String contractNo) {
        return repository.findByContractNo(requiredText(contractNo, "contractNo"));
    }

    @Transactional(readOnly = true)
    public List<WorkOverlapContractEngineerHistory> findHistoriesByContractNo(String contractNo) {
        return repository.findHistoriesByContractNo(requiredText(contractNo, "contractNo"));
    }

    @Transactional
    public void deleteHistory(String contractNo, long historyId) {
        String normalizedContractNo = requiredText(contractNo, "contractNo");
        if (!repository.deleteHistory(normalizedContractNo, historyId)) {
            throw ApplicationException.notFound("변경 이력을 찾을 수 없습니다.");
        }
    }

    @Transactional
    public WorkOverlapContractEngineer create(
            String contractNo,
            WorkOverlapContractEngineerCreateCommand request
    ) {
        if (request == null) {
            throw ApplicationException.badRequest("Request body is required.");
        }

        String normalizedContractNo = requiredText(contractNo, "contractNo");
        String engineerId = requiredText(request.engineerId(), "engineerId");
        Integer sequenceNo = request.sequenceNo();
        if (sequenceNo != null && sequenceNo < 1) {
            throw ApplicationException.badRequest("차수는 1 이상이어야 합니다.");
        }
        var command = new WorkOverlapContractEngineerSaveCommand(
                normalizedContractNo,
                null,
                0,
                engineerId,
                sequenceNo,
                trimToNull(request.field()),
                normalizeDate(request.participationDate()),
                basicDate(request.participationEndDate(), "참여종료일", false),
                trimToNull(request.participationType()),
                Boolean.TRUE.equals(request.pqTargetYn()),
                trimToNull(request.remark()),
                currentActorPort.currentActor()
        );
        var contract = findContract(normalizedContractNo);
        repository.create(command);
        var created = findByEngineerId(normalizedContractNo, engineerId, sequenceNo);
        notifyChange(contract, "등록");
        return created;
    }

    @Transactional
    public WorkOverlapContractEngineer update(
            String contractNo,
            String engineerId,
            Integer sequenceNo,
            WorkOverlapContractEngineerChangeCommand request
    ) {
        if (request == null) {
            throw ApplicationException.badRequest("Request body is required.");
        }

        String normalizedContractNo = requiredText(contractNo, "contractNo");
        String normalizedEngineerId = requiredText(engineerId, "engineerId");
        if (sequenceNo != null && sequenceNo < 1) {
            throw ApplicationException.badRequest("차수는 1 이상이어야 합니다.");
        }
        String beforeEngineerId = requiredText(request.beforeEngineerId(), "beforeEngineerId");
        String afterEngineerId = requiredText(request.afterEngineerId(), "afterEngineerId");
        if (!normalizedEngineerId.equals(beforeEngineerId)) {
            throw ApplicationException.badRequest("변경 전 기술인이 수정 대상과 일치하지 않습니다.");
        }
        if (request.sequenceNo() != null && request.sequenceNo() < 1) {
            throw ApplicationException.badRequest("차수는 1 이상이어야 합니다.");
        }
        String actor = currentActorPort.currentActor();
        var assignment = new WorkOverlapContractEngineerSaveCommand(
                normalizedContractNo,
                normalizedEngineerId,
                sequenceNo,
                afterEngineerId,
                request.sequenceNo(),
                optionalText(request.field(), 100, "분야"),
                normalizeDate(request.participationDate()),
                basicDate(request.participationEndDate(), "참여종료일", false),
                optionalText(request.participationType(), 100, "참여구분"),
                Boolean.TRUE.equals(request.pqTargetYn()),
                trimToNull(request.remark()),
                actor
        );
        var history = beforeEngineerId.equals(afterEngineerId) ? null : new WorkOverlapContractEngineerHistorySaveCommand(
                normalizedContractNo,
                beforeEngineerId,
                afterEngineerId,
                requiredText(request.changeContent(), "changeContent"),
                new WorkOverlapContractEngineerParticipation(
                        optionalText(request.historyField(), 100, "변경 전 분야"),
                        optionalText(request.historyParticipationType(), 100, "변경 전 참여구분"),
                        basicDate(request.historyParticipationStartDate(), "변경 전 참여시작일", false),
                        basicDate(request.historyParticipationEndDate(), "변경 전 참여종료일", false)
                ),
                new WorkOverlapContractEngineerParticipation(
                        assignment.field(), assignment.participationType(),
                        assignment.participationDate(), assignment.participationEndDate()
                ),
                actor
        );

        var contract = findContract(normalizedContractNo);
        boolean updated = repository.update(assignment);
        if (!updated) {
            throw ApplicationException.notFound("참여 기술자 정보를 찾을 수 없습니다.");
        }

        if (history != null) {
            repository.createHistory(history);
        }
        var saved = findByEngineerId(normalizedContractNo, afterEngineerId, assignment.sequenceNo());
        notifyChange(contract, "수정");
        return saved;
    }

    @Transactional
    public void delete(String contractNo, String engineerId, Integer sequenceNo) {
        String normalizedContractNo = requiredText(contractNo, "contractNo");
        String normalizedEngineerId = requiredText(engineerId, "engineerId");
        var contract = findContract(normalizedContractNo);
        findByEngineerId(normalizedContractNo, normalizedEngineerId, sequenceNo);
        if (!repository.delete(normalizedContractNo, normalizedEngineerId, sequenceNo)) {
            throw ApplicationException.notFound("참여 기술자 정보를 찾을 수 없습니다.");
        }
        notifyChange(contract, "삭제");
    }

    private WorkOverlapContract findContract(String contractNo) {
        return contracts.findById(contractNo)
                .orElseThrow(() -> ApplicationException.notFound("업무중복도 계약 정보를 찾을 수 없습니다."));
    }

    private void notifyChange(WorkOverlapContract contract, String action) {
        notifications.publish(WorkOverlapContractNoticeTarget.detail(contract.contractNo()),
                "업무중복도 계약 참여기술인 " + action, contract.serviceName());
    }

    private WorkOverlapContractEngineer findByEngineerId(String contractNo, String engineerId, Integer sequenceNo) {
        return repository.findByContractNo(contractNo).stream()
                .filter(engineer -> engineer.engineerId().equals(engineerId)
                        && java.util.Objects.equals(engineer.sequenceNo(), sequenceNo))
                .findFirst()
                .orElseThrow(() -> ApplicationException.notFound("참여 기술자 정보를 찾을 수 없습니다."));
    }

    private String normalizeDate(String value) {
        String normalized = trimToNull(value);
        return normalized == null ? null : normalized.replaceAll("\\D", "");
    }

}
