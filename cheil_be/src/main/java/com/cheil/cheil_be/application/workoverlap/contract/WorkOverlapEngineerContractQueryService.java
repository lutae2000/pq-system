package com.cheil.cheil_be.application.workoverlap.contract;

import static com.cheil.cheil_be.application.common.validation.InputValues.requiredText;

import com.cheil.cheil_be.application.common.exception.ApplicationException;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapEngineerContract;
import com.cheil.cheil_be.application.workoverlap.contract.port.in.WorkOverlapEngineerContractQueryUseCase;
import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapEngineerContractQueryRepository;
import com.cheil.cheil_be.application.workoverlap.model.WorkOverlapContractSelectionCriteria;
import java.time.Clock;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class WorkOverlapEngineerContractQueryService implements WorkOverlapEngineerContractQueryUseCase {
    private final WorkOverlapEngineerContractQueryRepository repository;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public Page<WorkOverlapEngineerContract> findEngineerContracts(
            String engineerId, String referenceDate, String remainingDays, Integer taskPeriodDays,
            boolean excludeCompleted, Pageable pageable
    ) {
        String normalizedEngineerId = requiredText(engineerId, "engineerId");
        var criteria = WorkOverlapContractSelectionCriteria.from(referenceDate, remainingDays, clock);
        if (taskPeriodDays != null && taskPeriodDays < 0) {
            throw ApplicationException.badRequest("taskPeriodDays must be nonnegative.");
        }
        return repository.findByEngineer(normalizedEngineerId, criteria.referenceDate(),
                criteria.remainingDays(), taskPeriodDays, excludeCompleted, pageable);
    }
}
