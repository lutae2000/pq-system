package com.cheil.cheil_be.application.workoverlap.contract.model;

public record WorkOverlapContractEngineerSaveCommand(
        String contractNo,
        String currentEngineerId,
        Integer currentSequenceNo,
        String engineerId,
        Integer sequenceNo,
        String field,
        String participationDate,
        String participationEndDate,
        String participationType,
        boolean pqTargetYn,
        String remark,
        String actor
) {
}
