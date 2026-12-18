package com.cheil.batch.g2bbidnotice.adapter.out.persistence;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
@RequiredArgsConstructor
@Slf4j
class BusinessNoticeStreamPublisher {

    private static final String CHANNEL = "cheileng:system-notices:changed";
    private static final String REVISION_KEY = "cheileng:system-notices:revision:BUSINESS";
    private final StringRedisTemplate valkey;

    @TransactionalEventListener
    public void afterCommit(BusinessNoticesChanged event) {
        try {
            valkey.opsForValue().increment(REVISION_KEY);
            valkey.convertAndSend(CHANNEL, "BUSINESS");
        } catch (DataAccessException exception) {
            log.warn("나라장터 업무 알림 변경 신호 전송에 실패했습니다.", exception);
        }
    }

    record BusinessNoticesChanged() {}
}
