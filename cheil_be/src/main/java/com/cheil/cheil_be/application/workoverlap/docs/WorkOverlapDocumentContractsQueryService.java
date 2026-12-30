package com.cheil.cheil_be.application.workoverlap.docs;

import static com.cheil.cheil_be.application.common.validation.InputValues.requiredPositive;
import static com.cheil.cheil_be.application.common.validation.InputValues.requiredText;

import com.cheil.cheil_be.adapter.in.web.workoverlap.contract.WorkOverlapEngineerContractResponse;
import com.cheil.cheil_be.adapter.in.web.workoverlap.docs.WorkOverlapDocumentEngineerContractsResponse;
import com.cheil.cheil_be.adapter.in.web.workoverlap.docs.WorkOverlapDocumentSavedContractResponse;
import com.cheil.cheil_be.application.workoverlap.docs.model.WorkOverlapDocumentContract;
import com.cheil.cheil_be.application.workoverlap.docs.model.WorkOverlapDocumentContractRow;
import com.cheil.cheil_be.application.workoverlap.docs.port.out.WorkOverlapDocumentContractQueryRepository;
import com.cheil.cheil_be.application.workoverlap.model.WorkOverlapContractSelectionCriteria;
import com.cheil.cheil_be.common.web.PageResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
public class WorkOverlapDocumentContractsQueryService {

    private final WorkOverlapDocumentContractQueryRepository repository;
    private final Clock clock;

    @Transactional(readOnly = true)
    public WorkOverlapDocumentEngineerContractsResponse findContracts(
            String engineerId,
            Long bidSeq,
            String workDutyId,
            String referenceDate,
            String remainingDays,
            Pageable pageable
    ) {
        String normalizedEngineerId = requiredText(engineerId, "engineerId");
        String normalizedWorkDutyId = requiredText(workDutyId, "workDutyId");
        requiredPositive(bidSeq, "bidSeq");

        var criteria = WorkOverlapContractSelectionCriteria.from(referenceDate, remainingDays, clock);
        List<WorkOverlapDocumentContractRow> availableRows = repository.findAvailable(
                normalizedEngineerId,
                bidSeq,
                normalizedWorkDutyId,
                criteria.referenceDate(),
                criteria.remainingDays()
        );
        List<WorkOverlapDocumentContractRow> savedRows = repository.findSaved(
                normalizedEngineerId,
                bidSeq,
                normalizedWorkDutyId,
                criteria.referenceDate(),
                criteria.remainingDays()
        );

        List<WorkOverlapEngineerContractResponse> pageRows = availableRows.stream()
                .skip(pageable.getOffset())
                .limit(pageable.getPageSize())
                .map(WorkOverlapDocumentContractRow::contract)
                .map(this::toResponse)
                .toList();
        PageResponse<WorkOverlapEngineerContractResponse> availableContracts = PageResponse.from(
                new PageImpl<>(pageRows, pageable, availableRows.size())
        );
        List<WorkOverlapDocumentSavedContractResponse> savedContracts = savedRows.stream()
                .sorted(Comparator.comparing(
                                WorkOverlapDocumentContractRow::displayOrder,
                                Comparator.nullsLast(Integer::compareTo)
                        )
                        .thenComparing(WorkOverlapDocumentContractRow::targetId))
                .map(row -> new WorkOverlapDocumentSavedContractResponse(
                        row.targetId(),
                        row.displayOrder(),
                        row.responsibility(),
                        toResponse(row.contract())
                ))
                .toList();

        return new WorkOverlapDocumentEngineerContractsResponse(
                availableContracts,
                savedContracts
        );
    }

    private WorkOverlapEngineerContractResponse toResponse(WorkOverlapDocumentContract contract) {
        return new WorkOverlapEngineerContractResponse(
                contract.contractNo(),
                contract.serviceType(),
                contract.clientName(),
                contract.supervisingDepartmentCode(),
                contract.publicContractYn(),
                contract.serviceName(),
                contract.constructionStartDate(),
                contract.constructionCompleteDate(),
                contract.managementServiceCompleteDate(),
                contract.constructionStopFromDate(),
                contract.constructionStopToDate(),
                contract.restartDate(),
                contract.contractAmount(),
                contract.shareAmount(),
                contract.performanceCertification(),
                contract.participateListDocument(),
                contract.cemsConfirm(),
                contract.cemsRegistered(),
                contract.remark(),
                contract.createdAt(),
                contract.createdId(),
                contract.lastChangedAt(),
                contract.lastChangedId(),
                contract.participationType(),
                contract.pqTargetYn(),
                contract.remainDate(),
                null,
                contract.checkYn(),
                null,
                null,
                false,
                null
        );
    }

}
