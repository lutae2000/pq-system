package com.cheil.cheil_be.application.bidnotice.model;

import java.math.BigDecimal;

public record BidNoticeClientSubmissionCount(
        String clientCode, String clientName, String region, String departmentCode, long count, BigDecimal amount,
        boolean total, boolean allClients
) {}
