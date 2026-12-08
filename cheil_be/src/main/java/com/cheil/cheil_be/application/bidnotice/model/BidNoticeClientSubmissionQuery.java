package com.cheil.cheil_be.application.bidnotice.model;

import java.util.List;

public record BidNoticeClientSubmissionQuery(
        int year, List<String> departmentCodes, List<String> regions, List<String> orderMethods, List<String> clientCodes
) {}
