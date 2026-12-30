package com.cheil.cheil_be.adapter.in.web.workoverlap.contract;

import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineer;

public record WorkOverlapContractEngineerResponse(
        long id,
        Integer sequenceNo,
        String engineerId,
        String name,
        String birthDate,
        String field,
        String participationDate,
        String participationEndDate,
        String participationType,
        Boolean pqTargetYn,
        String remark,
        Boolean retired
) {
    public static WorkOverlapContractEngineerResponse from(WorkOverlapContractEngineer engineer) {
        return new WorkOverlapContractEngineerResponse(
                engineer.id(),
                engineer.sequenceNo(),
                engineer.engineerId(),
                engineer.name(),
                engineer.birthDate(),
                engineer.field(),
                engineer.participationDate(),
                engineer.participationEndDate(),
                engineer.participationType(),
                engineer.pqTargetYn(),
                engineer.remark(),
                engineer.retired()
        );
    }
}
