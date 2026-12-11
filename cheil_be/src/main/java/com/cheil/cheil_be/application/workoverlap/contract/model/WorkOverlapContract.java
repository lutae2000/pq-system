package com.cheil.cheil_be.application.workoverlap.contract.model;

import java.math.BigDecimal;

public record WorkOverlapContract(
        String contractNo,
        String serviceType,
        String clientName,
        String supervisingDepartmentCode,
        boolean publicContractYn,
        String serviceName,
        String constructionStartDate,
        String constructionCompleteDate,
        String managementServiceCompleteDate,
        String constructionStopFromDate,
        String constructionStopToDate,
        String restartDate,
        BigDecimal contractAmount,
        BigDecimal shareAmount,
        String jointContractRatio,
        boolean performanceCertification,
        boolean participateListDocument,
        boolean cemsConfirm,
        boolean cemsRegistered,
        String remark,
        String createdAt,
        String createdId,
        String lastChangedAt,
        String lastChangedId,
        @lombok.With Integer remainDate
) {
}
