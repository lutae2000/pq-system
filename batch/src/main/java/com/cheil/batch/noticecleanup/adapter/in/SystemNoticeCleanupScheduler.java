package com.cheil.batch.noticecleanup.adapter.in;

import com.cheil.batch.common.batch.BatchJobRunner;
import java.time.Duration;
import org.springframework.batch.core.job.Job;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class SystemNoticeCleanupScheduler {
    private final Job cleanupJob;
    private final BatchJobRunner runner;
    private final boolean enabled;
    private final Duration lockTtl;

    public SystemNoticeCleanupScheduler(@Qualifier("systemNoticeCleanupJob") Job cleanupJob,
                                        BatchJobRunner runner,
                                        @Value("${batch.cleanup.system-notices.enabled}") boolean enabled,
                                        @Value("${batch.cleanup.system-notices.lock-ttl-minutes}") long lockTtlMinutes) {
        this.cleanupJob = cleanupJob;
        this.runner = runner;
        this.enabled = enabled;
        this.lockTtl = Duration.ofMinutes(lockTtlMinutes);
    }

    @Scheduled(cron = "${batch.cleanup.system-notices.cron}", zone = "${batch.cleanup.system-notices.zone}")
    public void run() {
        if (enabled) {
            runner.runWithLock(cleanupJob, lockTtl);
        }
    }
}
