package com.cheil.cheil_be.application.companyperformance.port.out;

import com.cheil.cheil_be.application.companyperformance.model.ConstructionKind;
import com.cheil.cheil_be.application.companyperformance.model.ConstructionKindCodes;

import java.util.List;

public interface CompanyPerformanceConstructionKindRepository {
    List<ConstructionKind> findByPerformanceSeq(Long seq);
    ConstructionKind findById(Long seq, Long id);
    Long create(Long seq, ConstructionKindCodes codes);
    int update(Long seq, Long id, ConstructionKindCodes codes);
    int delete(Long seq, Long id);
}
