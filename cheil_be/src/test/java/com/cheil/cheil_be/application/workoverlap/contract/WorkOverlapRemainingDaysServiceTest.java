package com.cheil.cheil_be.application.workoverlap.contract;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapRemainingDaysRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class WorkOverlapRemainingDaysServiceTest {
    private final WorkOverlapRemainingDaysRepository repository = mock(WorkOverlapRemainingDaysRepository.class);
    private final WorkOverlapRemainingDaysService service = new WorkOverlapRemainingDaysService(
            repository, Clock.fixed(Instant.parse("2026-12-01T16:00:00Z"), ZoneOffset.UTC));

    @Test
    void usesTheSameSeoulDateForListAndDraftPreview() {
        when(repository.findByContractNos(List.of("C0020"), "20261202")).thenReturn(Map.of("C0020", 516));
        when(repository.calculate("C0020", "20250430", "20280430", "20261202")).thenReturn(516);

        assertThat(service.forContracts(List.of("C0020"))).containsEntry("C0020", 516);
        assertThat(service.preview("C0020", "2025-04-30", "2028-04-30")).isEqualTo(516);
    }

    @Test
    void skipsRemainingDaysQueryForAnEmptyPage() {
        assertThat(service.forContracts(List.of())).isEmpty();
        verifyNoInteractions(repository);
    }
}
