package com.cheil.batch.noticecleanup.adapter.out.persistence;

import com.cheil.batch.noticecleanup.application.port.out.SystemNoticeCleanupPort;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class SystemNoticeCleanupPersistenceAdapter implements SystemNoticeCleanupPort {
    private final SystemNoticeCleanupMapper mapper;

    @Override
    public Optional<String> findEnabledRetentionDays() {
        return Optional.ofNullable(mapper.findEnabledRetentionDays());
    }

    @Override
    public int deleteExpiredNonSystemNotices(int retentionDays) {
        return mapper.deleteExpiredNonSystemNotices(retentionDays);
    }
}
