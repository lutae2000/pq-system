package com.cheil.cheil_be.application.workoverlap.contract.port.in;

import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapEngineerContract;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface WorkOverlapEngineerContractQueryUseCase {
    Page<WorkOverlapEngineerContract> findEngineerContracts(
            String engineerId, String referenceDate, String remainingDays, Integer taskPeriodDays,
            boolean excludeCompleted, Pageable pageable
    );
}
