package com.cheil.cheil_be.application.notice.service;

import com.cheil.cheil_be.application.notice.port.in.BusinessNotificationUseCase;
import com.cheil.cheil_be.application.notice.port.out.NoticeRepository;
import com.cheil.cheil_be.domain.notice.Notice;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class BusinessNotificationService implements BusinessNotificationUseCase {
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");
    private static final DateTimeFormatter FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");
    private static final int RETENTION_DAYS = 14;
    private static final int CONTENT_MAX_LENGTH = 255;

    private final NoticeRepository notices;
    private final Clock clock;

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void publish(String targetPath, String title, String content) {
        LocalDateTime now = LocalDateTime.ofInstant(clock.instant(), SEOUL);
        String publishedAt = now.format(FORMAT);
        String summary = content.codePointCount(0, content.length()) > CONTENT_MAX_LENGTH
                ? content.substring(0, content.offsetByCodePoints(0, CONTENT_MAX_LENGTH - 1)) + "…"
                : content;
        notices.save(new Notice(true, summary, now.plusDays(RETENTION_DAYS).format(FORMAT),
                publishedAt, "NOTICE-" + UUID.randomUUID(), false, publishedAt, title, targetPath, NOTICE_TYPE));
    }
}
