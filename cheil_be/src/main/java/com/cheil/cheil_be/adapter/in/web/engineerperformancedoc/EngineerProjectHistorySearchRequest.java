package com.cheil.cheil_be.adapter.in.web.engineerperformancedoc;

import com.cheil.cheil_be.application.engineerperformancedoc.model.EngineerProjectHistoryOrder;

public record EngineerProjectHistorySearchRequest(
        String engineerId,
        String relatedProjectHistoryConditions,
        EngineerProjectHistoryOrder order
) {
    public EngineerProjectHistorySearchRequest {
        if (order == null) {
            order = EngineerProjectHistoryOrder.RECENT_COMPLETION;
        }
    }
}
