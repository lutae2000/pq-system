package com.cheil.batch.noticecleanup.application.port.out;

import java.util.Optional;

public interface SystemNoticeCleanupPort {
    Optional<String> findEnabledRetentionDays();

    int deleteExpiredNonSystemNotices(int retentionDays);
}
