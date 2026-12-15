package com.cheil.cheil_be.application.engineerperformancedoc.port.in;

import com.cheil.cheil_be.application.engineerperformancedoc.model.EngineerProjectHistoryOrder;
import com.cheil.cheil_be.application.engineerperformancedoc.model.EngineerProjectHistoryReview;
import java.util.List;

public interface FindEngineerProjectHistoriesUseCase {
    List<EngineerProjectHistoryReview> findProjectHistories(
            String engineerId, String relatedProjectHistoryConditions, EngineerProjectHistoryOrder order);
}
