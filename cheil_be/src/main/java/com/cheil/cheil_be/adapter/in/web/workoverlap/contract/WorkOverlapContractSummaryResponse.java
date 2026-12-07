package com.cheil.cheil_be.adapter.in.web.workoverlap.contract;

import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractSummary;
import java.math.BigDecimal;

public record WorkOverlapContractSummaryResponse(
        long progressCount,
        long completedCount,
        long stoppedCount,
        long processedCount,
        long unprocessedCount,
        long contractCount,
        BigDecimal contractAmount
) {
    static WorkOverlapContractSummaryResponse from(WorkOverlapContractSummary value) {
        return new WorkOverlapContractSummaryResponse(
                value.progressCount(),
                value.completedCount(),
                value.stoppedCount(),
                value.processedCount(),
                value.unprocessedCount(),
                value.contractCount(),
                value.contractAmount()
        );
    }
}
