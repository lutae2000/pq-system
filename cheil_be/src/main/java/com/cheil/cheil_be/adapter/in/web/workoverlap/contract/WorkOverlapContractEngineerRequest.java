package com.cheil.cheil_be.adapter.in.web.workoverlap.contract;

import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineerCreateCommand;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Min;

public record WorkOverlapContractEngineerRequest(
        @Min(1) Integer sequenceNo,
        String engineerId,
        String field,
        String participationDate,
        @Pattern(regexp = "|[0-9]{8}|[0-9]{4}-[0-9]{2}-[0-9]{2}") String participationEndDate,
        String participationType,
        Boolean pqTargetYn,
        String remark
) {
    public WorkOverlapContractEngineerCreateCommand toCommand() {
        return new WorkOverlapContractEngineerCreateCommand(
                sequenceNo, engineerId, field, participationDate, participationEndDate, participationType, pqTargetYn, remark
        );
    }
}
