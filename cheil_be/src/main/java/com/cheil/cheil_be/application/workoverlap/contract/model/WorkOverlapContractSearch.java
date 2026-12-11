package com.cheil.cheil_be.application.workoverlap.contract.model;

public record WorkOverlapContractSearch(
        String keyword,
        String serviceType,
        String clientName,
        String engineerName,
        String constructionStartDateFrom,
        String constructionStartDateTo,
        Boolean performanceCertification,
        Boolean participateListDocument,
        Boolean cemsRegistered,
        String status,
        String referenceDate
) {
}
