package com.cheil.cheil_be.adapter.out.persistence.workoverlap.contract;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractCommand;
import java.math.BigDecimal;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.simple.JdbcClient;

class WorkOverlapContractRepositoryAdapterTest {
    private static final String CONTRACT_NO = "C0000001";
    private final WorkOverlapContractJpaRepository jpa = mock(WorkOverlapContractJpaRepository.class);
    private final WorkOverlapContractRepositoryAdapter repository =
            new WorkOverlapContractRepositoryAdapter(jpa, mock(JdbcClient.class));

    @Test
    void updatingOnlyTheAmountScaleDoesNotReportAChange() {
        when(jpa.findById(CONTRACT_NO)).thenReturn(Optional.of(
                new WorkOverlapContractEntity(CONTRACT_NO, command("기존 용역", "1000"))));

        var result = repository.update(CONTRACT_NO, command("기존 용역", "1000.00")).orElseThrow();

        assertThat(result.changed()).isFalse();
    }

    @Test
    void reportsActualContractChanges() {
        when(jpa.findById(CONTRACT_NO)).thenReturn(Optional.of(
                new WorkOverlapContractEntity(CONTRACT_NO, command("기존 용역", "1000"))));

        var result = repository.update(CONTRACT_NO, command("변경 용역", "1000")).orElseThrow();

        assertThat(result.changed()).isTrue();
        assertThat(result.contract().serviceName()).isEqualTo("변경 용역");
    }

    private WorkOverlapContractCommand command(String serviceName, String amount) {
        return new WorkOverlapContractCommand(null, null, null, null, serviceName, null, null, null,
                new BigDecimal(amount), null, null, null, null, null, null);
    }
}
