package com.cheil.cheil_be.adapter.in.web.workoverlap.contract;

import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineerHistory;

public record WorkOverlapContractEngineerHistoryResponse(
        Long id,
        String changedAt,
        String beforeEngineerId,
        String beforeEngineerName,
        String beforeEngineerBirthDate,
        String afterEngineerId,
        String afterEngineerName,
        String afterEngineerBirthDate,
        String beforeField,
        String beforeParticipationType,
        String beforeParticipationStartDate,
        String beforeParticipationEndDate,
        String afterField,
        String afterParticipationType,
        String afterParticipationStartDate,
        String afterParticipationEndDate,
        String changeContent
) {
    public static WorkOverlapContractEngineerHistoryResponse from(
            WorkOverlapContractEngineerHistory history
    ) {
        return new WorkOverlapContractEngineerHistoryResponse(
                history.id(),
                history.changedAt(),
                history.beforeEngineerId(),
                history.beforeEngineerName(),
                history.beforeEngineerBirthDate(),
                history.afterEngineerId(),
                history.afterEngineerName(),
                history.afterEngineerBirthDate(),
                history.beforeParticipation().field(),
                history.beforeParticipation().participationType(),
                history.beforeParticipation().participationStartDate(),
                history.beforeParticipation().participationEndDate(),
                history.afterParticipation().field(),
                history.afterParticipation().participationType(),
                history.afterParticipation().participationStartDate(),
                history.afterParticipation().participationEndDate(),
                history.changeContent()
        );
    }
}
