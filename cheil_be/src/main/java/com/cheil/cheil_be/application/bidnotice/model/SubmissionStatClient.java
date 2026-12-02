package com.cheil.cheil_be.application.bidnotice.model;

public record SubmissionStatClient(String code, String clientName, int sortOrder, boolean enabled) {
    public static final int CODE_MAX_LENGTH = 50;
    public static final int NAME_MAX_LENGTH = 300;
}
