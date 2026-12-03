package com.cheil.cheil_be.domain.department;

import java.time.Instant;
import java.time.LocalDate;

/**
 * 부서 도메인 객체.
 */
public record Department(
        String deptCode,
        String deptName,
        String deptDiv,
        String projDiv,
        boolean useYn,
        LocalDate terminateDate,
        String headquarterCode,
        String inputDutyId,
        Instant inputDate,
        String chgDutyId,
        Instant chgDate,
        String sortSeq,
        boolean mhYn,
        String costDept
) {
    public Department withPosition(String parentCode, String sequence, Instant now, String actor) {
        return new Department(deptCode, deptName, deptDiv, projDiv, useYn, terminateDate, parentCode,
                inputDutyId, inputDate, actor, now, sequence, mhYn, costDept);
    }
}
