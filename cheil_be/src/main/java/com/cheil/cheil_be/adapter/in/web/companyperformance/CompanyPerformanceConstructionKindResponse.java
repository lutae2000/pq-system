package com.cheil.cheil_be.adapter.in.web.companyperformance;

import com.cheil.cheil_be.application.companyperformance.model.ConstructionKind;

public record CompanyPerformanceConstructionKindResponse(
        Long id,
        Long seq,
        String level1Code,
        String level2Code,
        String level3Code
) {
    static CompanyPerformanceConstructionKindResponse from(ConstructionKind kind) {
        return new CompanyPerformanceConstructionKindResponse(
                kind.id(), kind.seq(), kind.level1Code(), kind.level2Code(), kind.level3Code());
    }
}
