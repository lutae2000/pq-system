package com.cheil.cheil_be.application.relatedprojecthistory.condition.port.in;

import com.cheil.cheil_be.application.relatedprojecthistory.condition.RelatedProjectHistoryConditionData;
import com.cheil.cheil_be.application.relatedprojecthistory.condition.RelatedProjectHistoryConditionScope;

/** PQ 관련 프로젝트 이력 조건 조회·저장 유스케이스. */
public interface RelatedProjectHistoryConditionUseCase {

    RelatedProjectHistoryConditionData findByBidSeq(Long bidSeq, RelatedProjectHistoryConditionScope scope);

    RelatedProjectHistoryConditionData save(Long bidSeq, RelatedProjectHistoryConditionScope scope, String conditionsJson);
}
