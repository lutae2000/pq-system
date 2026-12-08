package com.cheil.cheil_be.application.workoverlap.contract.model;

public record WorkOverlapContractEngineer(
        Integer sequenceNo,
        String engineerId,
        String name,
        String birthDate,
        String field,
        String participationDate,
        String participationEndDate,
        String participationType,
        Boolean pqTargetYn,
        String remark
) {
}
