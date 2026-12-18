package com.cheil.cheil_be.adapter.in.web.notice;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import com.cheil.cheil_be.domain.notice.NoticeCategory;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class NoticeEventStreamControllerTest {
    @Test
    void sendsChangeSignalsAndKeepalivesOverTheOpenResponse() throws Exception {
        var streams = new NoticeEventStream();
        var mvc = MockMvcBuilders.standaloneSetup(new NoticeEventStreamController(streams)).build();
        var response = mvc.perform(get("/system/notices/events").accept(MediaType.TEXT_EVENT_STREAM))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", MediaType.TEXT_EVENT_STREAM_VALUE))
                .andExpect(header().string("X-Accel-Buffering", "no"))
                .andExpect(request().asyncStarted())
                .andReturn().getResponse();

        streams.notifyChanged(NoticeCategory.SY);
        streams.notifyChanged(NoticeCategory.BUSINESS);
        streams.heartbeat();

        assertThat(response.getContentAsString().replace("data: \n", "data:\n")).containsSequence(
                "event:ready\ndata:\n\n", "event:notices-changed\ndata: SY\n\n",
                "event:notices-changed\ndata: BUSINESS\n\n", ":heartbeat\n\n");
    }

    @Test
    void countsOnlyActiveSubscriptions() throws Exception {
        var streams = new NoticeEventStream();
        var registry = new SimpleMeterRegistry();
        streams.bindTo(registry);
        var activeConnections = registry.get("notices.sse.connections.active").gauge();
        assertThat(activeConnections.value()).isZero();

        var mvc = MockMvcBuilders.standaloneSetup(new NoticeEventStreamController(streams)).build();
        var connection = mvc.perform(get("/system/notices/events").accept(MediaType.TEXT_EVENT_STREAM)).andReturn();
        assertThat(activeConnections.value()).isEqualTo(1);

        connection.getRequest().getAsyncContext().complete();
        assertThat(activeConnections.value()).isZero();
    }
}
