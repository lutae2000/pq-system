package com.cheil.batch.noticecleanup.application.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cheil.batch.noticecleanup.application.port.out.SystemNoticeCleanupPort;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class SystemNoticeCleanupServiceTest {
    private final SystemNoticeCleanupPort port = mock(SystemNoticeCleanupPort.class);
    private final SystemNoticeCleanupService service = new SystemNoticeCleanupService(port);

    @Test
    void usesTheEnabledPolicyValue() {
        when(port.findEnabledRetentionDays()).thenReturn(Optional.of("21"));
        when(port.deleteExpiredNonSystemNotices(21)).thenReturn(4);

        assertEquals(4, service.cleanup());
        verify(port).deleteExpiredNonSystemNotices(21);
    }

    @Test
    void skipsDeletionWhenNoPolicyIsEnabled() {
        when(port.findEnabledRetentionDays()).thenReturn(Optional.empty());

        assertEquals(0, service.cleanup());
        verify(port, never()).deleteExpiredNonSystemNotices(anyInt());
    }

    @ParameterizedTest
    @ValueSource(strings = {"0", "-1", "invalid"})
    void rejectsInvalidRetentionBeforeDeleting(String value) {
        when(port.findEnabledRetentionDays()).thenReturn(Optional.of(value));

        assertThrows(IllegalStateException.class, service::cleanup);
        verify(port, never()).deleteExpiredNonSystemNotices(anyInt());
    }
}
