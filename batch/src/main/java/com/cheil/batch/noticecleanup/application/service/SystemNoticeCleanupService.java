package com.cheil.batch.noticecleanup.application.service;

import com.cheil.batch.noticecleanup.application.port.in.CleanupSystemNoticesUseCase;
import com.cheil.batch.noticecleanup.application.port.out.SystemNoticeCleanupPort;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class SystemNoticeCleanupService implements CleanupSystemNoticesUseCase {
    private final SystemNoticeCleanupPort cleanupPort;

    @Override
    public int cleanup() {
        var policy = cleanupPort.findEnabledRetentionDays();
        if (policy.isEmpty()) {
            log.info("알림 정리 건너뜀. 보관 기간 정책이 없거나 비활성화되어 있습니다.");
            return 0;
        }

        int retentionDays;
        try {
            retentionDays = Integer.parseInt(policy.get().trim());
        } catch (NumberFormatException exception) {
            throw new IllegalStateException("알림 보관 기간은 양의 정수여야 합니다.", exception);
        }
        if (retentionDays < 1) {
            throw new IllegalStateException("알림 보관 기간은 1일 이상이어야 합니다.");
        }

        int deleted = cleanupPort.deleteExpiredNonSystemNotices(retentionDays);
        log.info("알림 정리 완료. 보관 기간={}일, 삭제={}건", retentionDays, deleted);
        return deleted;
    }
}
