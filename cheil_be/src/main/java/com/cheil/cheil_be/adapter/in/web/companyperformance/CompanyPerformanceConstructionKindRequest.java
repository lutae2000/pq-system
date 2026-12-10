package com.cheil.cheil_be.adapter.in.web.companyperformance;

import com.cheil.cheil_be.application.companyperformance.model.ConstructionKindCodes;

public record CompanyPerformanceConstructionKindRequest(
        String level1Code,
        String level2Code,
        String level3Code
) {
    ConstructionKindCodes toCommand() {
        return new ConstructionKindCodes(level1Code, level2Code, level3Code);
    }
}
