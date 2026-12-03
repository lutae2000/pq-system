package com.cheil.cheil_be.application.bidnotice.model;

import java.time.Instant;

public record SubmissionStatClient(String code, String clientName, int sortOrder, boolean enabled,
                                   Instant createdAt, String createdId, Instant lastChangedAt, String lastChangedId) {
    public SubmissionStatClient(String code, String clientName, int sortOrder, boolean enabled) {
        this(code, clientName, sortOrder, enabled, null, null, null, null);
    }

    public static final int CODE_MAX_LENGTH = 50;
    public static final int NAME_MAX_LENGTH = 300;
}
