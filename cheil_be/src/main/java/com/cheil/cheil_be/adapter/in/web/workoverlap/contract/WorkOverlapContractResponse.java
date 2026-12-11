package com.cheil.cheil_be.adapter.in.web.workoverlap.contract;

import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContract;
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
        boolean cemsRegistered,
        String remark,
        String createdAt,
        String createdId,
        String lastChangedAt,
        String lastChangedId,
        Integer remainDate
) {
    static WorkOverlapContractResponse from(WorkOverlapContract value) {
        return new WorkOverlapContractResponse(
                value.contractNo(),
                value.serviceType(),
                value.clientName(),
                value.supervisingDepartmentCode(),
                value.publicContractYn(),
                value.serviceName(),
                value.constructionStartDate(),
                value.constructionCompleteDate(),
                value.managementServiceCompleteDate(),
                value.constructionStopFromDate(),
                value.constructionStopToDate(),
                value.restartDate(),
                value.contractAmount(),
                value.shareAmount(),
                value.jointContractRatio(),
                value.performanceCertification(),
                value.participateListDocument(),
                value.cemsConfirm(),
                value.cemsRegistered(),
                value.remark(),
                value.createdAt(),
                value.createdId(),
                value.lastChangedAt(),
                value.lastChangedId(),
                value.remainDate()
        );
    }
}
