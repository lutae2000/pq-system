package com.cheil.cheil_be.application.bidnotice.model;

import java.util.List;

public record BidNoticeSubmissionDetailQuery(
        int firstYear, int lastYear, int fromMonth, int throughMonth, String departmentCode, boolean allDepartments,
        ClientScope client
) {
    public BidNoticeSubmissionDetailQuery(
            int firstYear, int lastYear, int fromMonth, int throughMonth, String departmentCode, boolean allDepartments
    ) {
        this(firstYear, lastYear, fromMonth, throughMonth, departmentCode, allDepartments, null);
    }

    public record ClientScope(
            String code, boolean allClients, List<String> regions, List<String> departmentCodes, List<String> orderMethods
    ) {
        public ClientScope(String code, String region, List<String> departmentCodes, List<String> orderMethods) {
            this(code, false, List.of(region), departmentCodes, orderMethods);
        }
    }
}
