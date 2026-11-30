package com.cheil.cheil_be.application.workoverlap.contract.model;

public record WorkOverlapContractEngineerHistory(
        Long id,
        String changedAt,
        String beforeEngineerId,
        String beforeEngineerName,
        String beforeEngineerBirthDate,
        String afterEngineerId,
        String afterEngineerName,
        String afterEngineerBirthDate,
        WorkOverlapContractEngineerParticipation beforeParticipation,
        WorkOverlapContractEngineerParticipation afterParticipation,
        String changeContent
) {
}
