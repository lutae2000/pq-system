package com.cheil.cheil_be.application.workoverlap.contract.port.out;

import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapEngineerContract;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface WorkOverlapEngineerContractQueryRepository {
    Page<WorkOverlapEngineerContract> findByEngineer(
            String engineerId, String referenceDate, int remainingDays, Integer taskPeriodDays,
            boolean excludeCompleted, Pageable pageable
    );
}
