package com.cheil.cheil_be.application.companyperformance.port.in;

import java.util.List;

import com.cheil.cheil_be.application.companyperformance.model.ConstructionKind;
import com.cheil.cheil_be.application.companyperformance.model.ConstructionKindCodes;

public interface CompanyPerformanceConstructionKindUseCase {
    List<ConstructionKind> findByPerformanceSeq(Long seq);
    ConstructionKind create(Long seq, ConstructionKindCodes codes);
    ConstructionKind update(Long seq, Long id, ConstructionKindCodes codes);
    void delete(Long seq, Long id);
}
