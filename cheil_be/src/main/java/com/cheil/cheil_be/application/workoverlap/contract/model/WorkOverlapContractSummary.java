package com.cheil.cheil_be.application.workoverlap.contract.model;

import java.math.BigDecimal;

public record WorkOverlapContractSummary(
        long progressCount,
        long completedCount,
        long stoppedCount,
        long processedCount,
        long unprocessedCount,
        long contractCount,
        BigDecimal contractAmount
) {
}
