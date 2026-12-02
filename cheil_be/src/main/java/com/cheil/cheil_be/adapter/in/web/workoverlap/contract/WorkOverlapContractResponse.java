package com.cheil.cheil_be.adapter.in.web.workoverlap.contract;

import java.math.BigDecimal;

public record WorkOverlapContractResponse(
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
        String remark,
        String createdAt,
        String createdId,
        String lastChangedAt,
        String lastChangedId,
        Integer remainDate
) {
}
