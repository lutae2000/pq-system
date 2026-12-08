package com.cheil.cheil_be.config.notice;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.after;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cheil.cheil_be.adapter.in.web.notice.NoticeEventStream;
import com.cheil.cheil_be.application.notice.model.NoticeChanged;
import java.sql.Connection;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.transaction.event.TransactionalEventListenerFactory;
import org.springframework.transaction.support.TransactionTemplate;

class NoticeStreamConfigurationTest {
    @Test
    @EnabledIfEnvironmentVariable(named = "NOTICE_STREAM_TEST_VALKEY_PORT", matches = "\\d+")
    void broadcastsCommittedChangesAndRecoversAMissedSignal() throws Exception {
        int port = Integer.parseInt(System.getenv("NOTICE_STREAM_TEST_VALKEY_PORT"));
        var first = mock(NoticeEventStream.class);
        var second = mock(NoticeEventStream.class);

        try (var context = new AnnotationConfigApplicationContext()) {
            context.registerBean(RedisConnectionFactory.class, () -> new LettuceConnectionFactory("127.0.0.1", port));
            context.registerBean(StringRedisTemplate.class, () -> new StringRedisTemplate(context.getBean(RedisConnectionFactory.class)));
            context.registerBean(NoticeEventStream.class, () -> first);
            context.registerBean(TransactionalEventListenerFactory.class);
            context.register(NoticeStreamConfiguration.class);
            context.refresh();

            var valkey = context.getBean(StringRedisTemplate.class);
            var otherConfiguration = new NoticeStreamConfiguration(valkey, second);
            var otherInstance = otherConfiguration.noticeChangeListener(context.getBean(RedisConnectionFactory.class));
            otherInstance.afterPropertiesSet();
            otherInstance.start();
            try {
                var dataSource = mock(DataSource.class);
                when(dataSource.getConnection()).thenAnswer(call -> mock(Connection.class));
                var transaction = new TransactionTemplate(new DataSourceTransactionManager(dataSource));

                transaction.executeWithoutResult(status -> {
                    context.publishEvent(new NoticeChanged());
                    status.setRollbackOnly();
                });
                verify(first, after(200).never()).notifyChanged();
                verify(second, after(200).never()).notifyChanged();

                transaction.executeWithoutResult(status -> context.publishEvent(new NoticeChanged()));
                verify(first, timeout(3_000)).notifyChanged();
                verify(second, timeout(3_000)).notifyChanged();

                // 변경 버전은 저장됐지만 이 인스턴스가 Pub/Sub 신호를 놓친 상황이다.
                valkey.opsForValue().increment("cheileng:system-notices:revision");
                otherConfiguration.reconcileNoticeChanges();
                otherConfiguration.reconcileNoticeChanges();
                verify(second, times(2)).notifyChanged();
            } finally {
                otherInstance.destroy();
            }
        }
    }

    @Test
    void retriesPublishingAfterValkeyRecovers() {
        var valkey = mock(StringRedisTemplate.class);
        ValueOperations<String, String> versions = mock();
        var stream = mock(NoticeEventStream.class);
        when(valkey.opsForValue()).thenReturn(versions);
        when(versions.increment(anyString())).thenThrow(new RedisConnectionFailureException("offline")).thenReturn(1L);
        when(versions.get(anyString())).thenReturn("1");
        var configuration = new NoticeStreamConfiguration(valkey, stream);

        configuration.afterNoticeChange(new NoticeChanged());
        verify(stream).notifyChanged();

        configuration.reconcileNoticeChanges();
        configuration.reconcileNoticeChanges();
        verify(valkey).convertAndSend("cheileng:system-notices:changed", "1");
        verify(versions, times(2)).increment(anyString());
    }
}
