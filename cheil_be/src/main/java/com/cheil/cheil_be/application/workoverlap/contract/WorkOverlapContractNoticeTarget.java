package com.cheil.cheil_be.application.workoverlap.contract;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

final class WorkOverlapContractNoticeTarget {
    static final String MENU_PATH = "/work-overlap/contracts";

    private WorkOverlapContractNoticeTarget() {
    }

    static String detail(String contractNo) {
        return MENU_PATH + "?contractNo=" + URLEncoder.encode(contractNo, StandardCharsets.UTF_8);
    }
}
