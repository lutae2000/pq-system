package com.cheil.cheil_be.application.workoverlap.contract;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import com.cheil.cheil_be.application.common.exception.ApplicationException;
import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapEngineerContractQueryRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageRequest;

class WorkOverlapEngineerContractQueryServiceTest {
    private final WorkOverlapEngineerContractQueryRepository repository = mock(WorkOverlapEngineerContractQueryRepository.class);
    private final WorkOverlapEngineerContractQueryService service = new WorkOverlapEngineerContractQueryService(
            repository, Clock.fixed(Instant.parse("2026-12-01T16:00:00Z"), ZoneOffset.UTC));

    @Test
    void normalizesInputsAndUsesSeoulDateByDefault() {
        var pageable = PageRequest.of(0, 20);

        service.findEngineerContracts(" ENG-01 ", null, "90", 365, true, pageable);
        service.findEngineerContracts("ENG-01", "2026-03-19", "12", null, false, pageable);

        verify(repository).findByEngineer("ENG-01", "20261202", 90, 365, true, pageable);
        verify(repository).findByEngineer("ENG-01", "20260319", 12, null, false, pageable);
    }

    @Test
    void rejectsInvalidDatesAndOutOfRangeThresholdsBeforeQuerying() {
        var pageable = PageRequest.of(0, 20);

        assertThatThrownBy(() -> service.findEngineerContracts("ENG-01", "2026-02-30", "90", 365, false, pageable))
                .isInstanceOf(ApplicationException.class);
        assertThatThrownBy(() -> service.findEngineerContracts("ENG-01", "20261202", "2147483648", 365, false, pageable))
                .isInstanceOf(ApplicationException.class);
        assertThatThrownBy(() -> service.findEngineerContracts("ENG-01", "20261202", "90", -1, false, pageable))
                .isInstanceOf(ApplicationException.class);
        verifyNoInteractions(repository);
    }
}
