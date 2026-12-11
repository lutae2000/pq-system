package com.cheil.cheil_be.application.workoverlap.contract.model;

import java.math.BigDecimal;

public record WorkOverlapContractCommand(
        String serviceType,
        String clientName,
        String supervisingDepartmentCode,
        Boolean publicContractYn,
        String serviceName,
        String constructionStartDate,
        String constructionCompleteDate,
        String managementServiceCompleteDate,
        BigDecimal contractAmount,
        BigDecimal shareAmount,
        String jointContractRatio,
        Boolean performanceCertification,
        Boolean participateListDocument,
        Boolean cemsConfirm,
        Boolean cemsRegistered,
        String remark
) {
}
