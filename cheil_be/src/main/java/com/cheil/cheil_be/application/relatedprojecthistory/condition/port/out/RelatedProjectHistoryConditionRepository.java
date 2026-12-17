package com.cheil.cheil_be.application.relatedprojecthistory.condition.port.out;

import com.cheil.cheil_be.application.relatedprojecthistory.condition.RelatedProjectHistoryConditionData;
import com.cheil.cheil_be.application.relatedprojecthistory.condition.RelatedProjectHistoryConditionScope;

import java.util.Optional;

public interface RelatedProjectHistoryConditionRepository {

    Optional<RelatedProjectHistoryConditionData> find(Long bidSeq, String employeeNo, RelatedProjectHistoryConditionScope scope);

    RelatedProjectHistoryConditionData save(
            Long bidSeq,
            String employeeNo,
            RelatedProjectHistoryConditionScope scope,
            String conditionsJson
    );
}
