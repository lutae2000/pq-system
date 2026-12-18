package com.cheil.cheil_be.config.notice;

import com.cheil.cheil_be.adapter.in.web.notice.NoticeEventStream;
import com.cheil.cheil_be.application.notice.model.NoticeChanged;
import com.cheil.cheil_be.domain.notice.NoticeCategory;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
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
    private final Set<NoticeCategory> pendingRevisions = ConcurrentHashMap.newKeySet();
    private final Map<String, String> observedRevisions = new HashMap<>();

    @Bean
    RedisMessageListenerContainer noticeChangeListener(RedisConnectionFactory connectionFactory) {
        var listener = new RedisMessageListenerContainer();
        listener.setConnectionFactory(connectionFactory);
        listener.addMessageListener((message, pattern) -> {
            switch (new String(message.getBody(), StandardCharsets.UTF_8)) {
                case "SY" -> refreshIfChanged(NoticeCategory.SY);
                case "BUSINESS" -> refreshIfChanged(NoticeCategory.BUSINESS);
                case "changed" -> notifyBothCategories();
                default -> refreshLegacyRevision();
            }
        }, new ChannelTopic(CHANNEL));
        return listener;
    }

    // 트랜잭션이 커밋된 뒤에 알려야 브라우저의 재조회에서 변경 내용이 보인다.
    @TransactionalEventListener
    public void afterNoticeChange(NoticeChanged event) {
        if (!publishRevision(event.category())) streams.notifyChanged(event.category());
    }

    // 브라우저 연결이 살아 있어도 Pub/Sub 신호가 누락될 수 있어 서버당 한 번씩 버전을 확인한다.
    @Scheduled(fixedDelay = 20_000)
    void reconcileNoticeChanges() {
        for (var category : NoticeCategory.values()) {
            if (pendingRevisions.remove(category)) publishRevision(category);
            refreshIfChanged(category);
        }
        refreshLegacyRevision();
    }

    private boolean publishRevision(NoticeCategory category) {
        try {
            valkey.opsForValue().increment(revisionKey(category));
            valkey.convertAndSend(CHANNEL, category.name());
            return true;
        } catch (DataAccessException exception) {
            pendingRevisions.add(category);
            log.debug("Will retry broadcasting the notice revision", exception);
            return false;
        }
    }

    private void refreshIfChanged(NoticeCategory category) {
        try {
            if (observeRevision(revisionKey(category))) streams.notifyChanged(category);
        } catch (DataAccessException exception) {
            log.debug("Could not check the notice revision", exception);
        }
    }

    private void refreshLegacyRevision() {
        try {
            if (observeRevision(REVISION_KEY)) notifyBothCategories();
        } catch (DataAccessException exception) {
            log.debug("Could not check the legacy notice revision", exception);
        }
    }

    private void notifyBothCategories() {
        for (var category : NoticeCategory.values()) streams.notifyChanged(category);
    }

    private static String revisionKey(NoticeCategory category) {
        return REVISION_KEY + ":" + category.name();
    }

    private synchronized boolean observeRevision(String key) {
        String revision = valkey.opsForValue().get(key);
        return !Objects.equals(observedRevisions.put(key, revision), revision);
    }
}
