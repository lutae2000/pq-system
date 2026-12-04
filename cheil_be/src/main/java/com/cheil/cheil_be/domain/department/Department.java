package com.cheil.cheil_be.domain.department;

import java.time.Instant;
import java.time.LocalDate;

/**
 * 부서 도메인 객체.
 */
public record Department(
        String deptCode,
        String deptName,
        boolean useYn,
        LocalDate terminateDate,
        String parentDeptCode,
        String inputDutyId,
        Instant inputDate,
        String chgDutyId,
        Instant chgDate,
        String sortSeq,
        boolean mhYn,
        String costDept,
        int deptLevel
) {
    public Department withPosition(String parentCode, String sequence, int level, Instant now, String actor) {
        return new Department(deptCode, deptName, useYn, terminateDate, parentCode,
                inputDutyId, inputDate, actor, now, sequence, mhYn, costDept, level);
    }
}
