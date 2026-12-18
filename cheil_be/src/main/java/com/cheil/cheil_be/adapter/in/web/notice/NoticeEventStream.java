package com.cheil.cheil_be.adapter.in.web.notice;

import com.cheil.cheil_be.domain.notice.NoticeCategory;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.binder.MeterBinder;
import java.io.IOException;
import java.time.Duration;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@Component
public class NoticeEventStream implements MeterBinder {
    private static final Duration CONNECTION_LIFETIME = Duration.ofMinutes(15);
    private final Set<SseEmitter> subscribers = ConcurrentHashMap.newKeySet();

    @Override
    public void bindTo(MeterRegistry registry) {
        Gauge.builder("notices.sse.connections.active", subscribers, Set::size)
                .description("Active notice SSE connections")
                .register(registry);
    }

    SseEmitter subscribe() {
        var emitter = new SseEmitter(CONNECTION_LIFETIME.toMillis());
        emitter.onCompletion(() -> subscribers.remove(emitter));
        emitter.onTimeout(() -> {
            subscribers.remove(emitter);
            emitter.complete();
        });
        emitter.onError(error -> subscribers.remove(emitter));
        subscribers.add(emitter);
        send(emitter, SseEmitter.event().name("ready").data(""));
        return emitter;
    }

    public void notifyChanged(NoticeCategory category) {
        // 공지 본문은 기존 목록 API에서 사용자 권한을 확인한 뒤 반환한다.
        subscribers.forEach(emitter -> send(emitter, SseEmitter.event().name("notices-changed").data(category.name())));
    }

    @Scheduled(fixedDelay = 20_000)
    void heartbeat() {
        subscribers.forEach(emitter -> send(emitter, SseEmitter.event().comment("heartbeat")));
    }

    private void send(SseEmitter emitter, SseEmitter.SseEventBuilder event) {
        try {
            emitter.send(event);
        } catch (IOException | IllegalStateException disconnected) {
            subscribers.remove(emitter);
        }
    }
}
