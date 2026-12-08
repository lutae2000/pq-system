package com.cheil.cheil_be.config.notice;

import com.cheil.cheil_be.adapter.in.web.notice.NoticeEventStream;
import com.cheil.cheil_be.application.notice.model.NoticeChanged;
import java.nio.charset.StandardCharsets;
import java.util.Objects;
import java.util.concurrent.atomic.AtomicBoolean;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.event.TransactionalEventListener;

@Slf4j
@Configuration(proxyBeanMethods = false)
@RequiredArgsConstructor
public class NoticeStreamConfiguration {
    private static final String CHANNEL = "cheileng:system-notices:changed";
    private static final String REVISION_KEY = "cheileng:system-notices:revision";
    private final StringRedisTemplate valkey;
    private final NoticeEventStream streams;
    private final AtomicBoolean revisionPending = new AtomicBoolean();
    private String observedRevision;

    @Bean
    RedisMessageListenerContainer noticeChangeListener(RedisConnectionFactory connectionFactory) {
        var listener = new RedisMessageListenerContainer();
        listener.setConnectionFactory(connectionFactory);
        listener.addMessageListener((message, pattern) -> {
            // 순차 배포 중에는 기존 인스턴스가 버전 없이 보낸 신호도 처리한다.
            if ("changed".equals(new String(message.getBody(), StandardCharsets.UTF_8))) {
                streams.notifyChanged();
            } else {
                refreshIfChanged();
            }
        }, new ChannelTopic(CHANNEL));
        return listener;
    }

    // 트랜잭션이 커밋된 뒤에 알려야 브라우저의 재조회에서 변경 내용이 보인다.
    @TransactionalEventListener
    public void afterNoticeChange(NoticeChanged event) {
        if (!publishRevision()) streams.notifyChanged();
    }

    // 브라우저 연결이 살아 있어도 Pub/Sub 신호가 누락될 수 있어 서버당 한 번씩 버전을 확인한다.
    @Scheduled(fixedDelay = 20_000)
    void reconcileNoticeChanges() {
        if (revisionPending.getAndSet(false)) publishRevision();
        refreshIfChanged();
    }

    private boolean publishRevision() {
        try {
            Long revision = valkey.opsForValue().increment(REVISION_KEY);
            valkey.convertAndSend(CHANNEL, String.valueOf(revision));
            return true;
        } catch (DataAccessException exception) {
            revisionPending.set(true);
            log.debug("Will retry broadcasting the notice revision", exception);
            return false;
        }
    }

    private void refreshIfChanged() {
        try {
            if (observeRevision()) streams.notifyChanged();
        } catch (DataAccessException exception) {
            log.debug("Could not check the notice revision", exception);
        }
    }

    private synchronized boolean observeRevision() {
        String revision = valkey.opsForValue().get(REVISION_KEY);
        if (Objects.equals(observedRevision, revision)) return false;
        observedRevision = revision;
        return true;
    }
}
