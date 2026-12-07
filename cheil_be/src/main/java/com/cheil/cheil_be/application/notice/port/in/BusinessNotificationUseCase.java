package com.cheil.cheil_be.application.notice.port.in;

public interface BusinessNotificationUseCase {
    String NOTICE_TYPE = "BUSINESS";

    void publish(String targetPath, String title, String content);
}
