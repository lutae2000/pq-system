package com.cheil.cheil_be.application.workoverlap.contract.model;

public record WorkOverlapSuspension(Long id, Long rowNo, String stopStartDate, String stopEndDate, String restartDate) {
}
