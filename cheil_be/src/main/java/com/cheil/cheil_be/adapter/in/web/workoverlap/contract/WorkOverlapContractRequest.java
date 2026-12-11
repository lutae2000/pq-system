package com.cheil.cheil_be.adapter.in.web.workoverlap.contract;

import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractCommand;
import jakarta.validation.constraints.NotBlank;
import java.math.BigDecimal;

public record WorkOverlapContractRequest(
        String serviceType,
        String clientName,
        String supervisingDepartmentCode,
        Boolean publicContractYn,
        @NotBlank String serviceName,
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
    WorkOverlapContractCommand toCommand() {
        return new WorkOverlapContractCommand(
                serviceType,
                clientName,
                supervisingDepartmentCode,
                publicContractYn,
                serviceName,
                constructionStartDate,
                constructionCompleteDate,
                managementServiceCompleteDate,
                contractAmount,
                shareAmount,
                jointContractRatio,
                performanceCertification,
                participateListDocument,
                cemsConfirm,
                cemsRegistered,
                remark
        );
    }
}
