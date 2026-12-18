package com.cheil.cheil_be.domain.notice;

public enum NoticeCategory {
    SY,
    BUSINESS;

    public static NoticeCategory fromType(String type) {
        String code = type == null ? "" : type.trim();
        return code.isEmpty() || "SY".equalsIgnoreCase(code) || "system".equalsIgnoreCase(code)
                ? SY
                : BUSINESS;
    }
}
