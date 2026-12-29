package com.cheil.cheil_be.adapter.in.web.workoverlap.contract;

import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapEngineerContract;
import java.math.BigDecimal;

public record WorkOverlapEngineerContractResponse(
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
        Boolean engineerHistoryYn
) {
    static WorkOverlapEngineerContractResponse from(WorkOverlapEngineerContract contract) {
        return new WorkOverlapEngineerContractResponse(
                contract.contractNo(),
                contract.serviceType(),
                contract.clientName(),
                contract.supervisingDepartmentCode(),
                contract.publicContractYn(),
                contract.serviceName(),
                contract.constructionStartDate(),
                contract.constructionCompleteDate(),
                contract.managementServiceCompleteDate(),
                contract.constructionStopFromDate(),
                contract.constructionStopToDate(),
                contract.restartDate(),
                contract.contractAmount(),
                contract.shareAmount(),
                contract.performanceCertification(),
                contract.participateListDocument(),
                contract.cemsConfirm(),
                contract.cemsRegistered(),
                contract.remark(),
                contract.createdAt(),
                contract.createdId(),
                contract.lastChangedAt(),
                contract.lastChangedId(),
                contract.participationType(),
                contract.pqTargetYn(),
                contract.remainDate(),
                contract.recognizedDays(),
                contract.checkYn(),
                contract.beforeEngineerId(),
                contract.afterEngineerId(),
                contract.engineerHistoryYn()
        );
    }
}
