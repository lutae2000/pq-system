package com.cheil.cheil_be.application.workoverlap.contract.model;

import java.math.BigDecimal;

public record WorkOverlapEngineerContract(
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
        boolean performanceCertification,
        boolean participateListDocument,
        boolean cemsConfirm,
        boolean cemsRegistered,
        String remark,
        String createdAt,
        String createdId,
        String lastChangedAt,
        String lastChangedId,
        String participationType,
        Boolean pqTargetYn,
        Integer remainDate,
        Integer recognizedDays,
        Boolean checkYn,
        String beforeEngineerId,
        String afterEngineerId,
        Boolean engineerHistoryYn,
        boolean assignedEngineer
) {
}
