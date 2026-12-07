package com.cheil.cheil_be.application.workoverlap.contract;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cheil.cheil_be.application.notice.port.in.BusinessNotificationUseCase;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapSuspension;
import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapSuspensionRepository;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class WorkOverlapSuspensionServiceTest {
    @Test
    void publishesTheContractNameWhenPeriodInformationChanges() {
        var repository = mock(WorkOverlapSuspensionRepository.class);
        var notifications = mock(BusinessNotificationUseCase.class);
        var service = new WorkOverlapSuspensionService(repository, () -> "actor", notifications);
        var suspension = new WorkOverlapSuspension(1L, null, "20261207", null, null);
        when(repository.findContractName("C0000001")).thenReturn(Optional.of("교량 설계 용역"));
        when(repository.save("C0000001", suspension, "actor")).thenReturn(true);

        service.save("C0000001", suspension);

        verify(notifications).publish("/work-overlap/contracts?contractNo=C0000001",
                "업무중복도 계약 기간정보 수정", "교량 설계 용역");
    }
}
