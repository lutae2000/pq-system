package com.cheil.cheil_be.application.workoverlap.contract.port.in;

public interface WorkOverlapRemainingDaysUseCase {
    Integer preview(String contractNo, String serviceEnd, String managementEnd);
}
