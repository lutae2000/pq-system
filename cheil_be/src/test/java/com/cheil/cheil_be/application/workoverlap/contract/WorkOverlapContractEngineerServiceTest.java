package com.cheil.cheil_be.application.workoverlap.contract;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import com.cheil.cheil_be.application.common.exception.ApplicationException;
import com.cheil.cheil_be.application.notice.port.in.BusinessNotificationUseCase;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContract;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineer;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineerChangeCommand;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineerCreateCommand;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineerHistorySaveCommand;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineerParticipation;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineerSaveCommand;
import com.cheil.cheil_be.application.workoverlap.contract.port.in.WorkOverlapContractEngineerUseCase;
import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapContractEngineerRepository;
import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapContractRepository;

class WorkOverlapContractEngineerServiceTest {
    private final WorkOverlapContractEngineerRepository repository = mock(WorkOverlapContractEngineerRepository.class);
    private final WorkOverlapContractRepository contracts = mock(WorkOverlapContractRepository.class);
    private final BusinessNotificationUseCase notifications = mock(BusinessNotificationUseCase.class);
    private final WorkOverlapContractEngineerUseCase useCase = new WorkOverlapContractEngineerService(repository, contracts, () -> "actor", notifications);

    @BeforeEach
    void provideContract() {
        var contract = mock(WorkOverlapContract.class);
        when(contract.contractNo()).thenReturn("C0001");
        when(contract.serviceName()).thenReturn("교량 설계 용역");
        when(contracts.findById("C0001")).thenReturn(Optional.of(contract));
    }

    @Test
    void createPassesBothDatesToRepository() {
        when(repository.create(any())).thenReturn(101L);
        when(repository.findById("C0001", 101L)).thenReturn(Optional.of(engineer("2026-11-30")));

        var result = useCase.create("C0001", new WorkOverlapContractEngineerCreateCommand(
                1, "E1", null, "2026-11-01", "2026-11-30", null, false, null
        ));

        var command = ArgumentCaptor.forClass(WorkOverlapContractEngineerSaveCommand.class);
        verify(repository).create(command.capture());
        assertThat(command.getValue().participationDate()).isEqualTo("20261101");
        assertThat(command.getValue().participationEndDate()).isEqualTo("20261130");
        assertThat(result.participationEndDate()).isEqualTo("2026-11-30");
        verify(notifications).publish("/work-overlap/contracts?contractNo=C0001", "업무중복도 계약 참여기술인 등록", "교량 설계 용역");
    }

    @Test
    void createReturnsTheRowWithTheGeneratedId() {
        when(repository.create(any())).thenReturn(102L);
        when(repository.findById("C0001", 102L)).thenReturn(Optional.of(
                new WorkOverlapContractEngineer(102L, 2, "E1", null, null, null, "2026-12-01", "2026-12-31", null, false, null)
        ));

        var result = useCase.create("C0001", new WorkOverlapContractEngineerCreateCommand(
                2, "E1", null, "2026-12-01", "2026-12-31", null, false, null
        ));

        assertThat(result.sequenceNo()).isEqualTo(2);
        assertThat(result.id()).isEqualTo(102L);
        var command = ArgumentCaptor.forClass(WorkOverlapContractEngineerSaveCommand.class);
        verify(repository).create(command.capture());
        assertThat(command.getValue().sequenceNo()).isEqualTo(2);
    }

    @Test
    void createWithoutSequenceKeepsItEmpty() {
        when(repository.create(any())).thenReturn(103L);
        when(repository.findById("C0001", 103L)).thenReturn(Optional.of(
                new WorkOverlapContractEngineer(103L, null, "E1", null, null, null, null, null, null, false, null)
        ));

        var result = useCase.create("C0001", new WorkOverlapContractEngineerCreateCommand(
                null, "E1", null, null, null, null, false, null
        ));

        assertThat(result.sequenceNo()).isNull();
        var command = ArgumentCaptor.forClass(WorkOverlapContractEngineerSaveCommand.class);
        verify(repository).create(command.capture());
        assertThat(command.getValue().sequenceNo()).isNull();
    }

    @Test
    void deleteTargetsOnlyTheSelectedId() {
        when(repository.delete("C0001", 102L)).thenReturn(true);
        useCase.delete("C0001", 102L);
        verify(repository).delete("C0001", 102L);
    }

    @Test
    void inlineUpdateCanClearEndDateWithoutCreatingHistory() {
        when(repository.update(eq(101L), eq("E1"), any())).thenReturn(true);
        when(repository.findById("C0001", 101L)).thenReturn(Optional.of(engineer(null)));

        useCase.update("C0001", 101L, new WorkOverlapContractEngineerChangeCommand(
                1, "E1", "E1", "", null, null, null, null, "건축", "20261101", null, "분야참여", true, "수정한 비고"
        ));

        var command = ArgumentCaptor.forClass(WorkOverlapContractEngineerSaveCommand.class);
        verify(repository).update(eq(101L), eq("E1"), command.capture());
        assertThat(command.getValue().field()).isEqualTo("건축");
        assertThat(command.getValue().participationType()).isEqualTo("분야참여");
        assertThat(command.getValue().pqTargetYn()).isTrue();
        assertThat(command.getValue().remark()).isEqualTo("수정한 비고");
        assertThat(command.getValue().participationEndDate()).isNull();
        verify(repository, never()).createHistory(any());
        verify(notifications).publish("/work-overlap/contracts?contractNo=C0001", "업무중복도 계약 참여기술인 수정", "교량 설계 용역");
    }

    @Test
    void updateStoresBothSetsOfParticipationDetailsInHistory() {
        when(repository.update(eq(101L), eq("E1"), any())).thenReturn(true);
        when(repository.findById("C0001", 101L)).thenReturn(Optional.of(engineer("2026-11-27")), Optional.of(
                new WorkOverlapContractEngineer(101L, 1, "E2", null, null, null, "2026-11-28", "2026-12-31", null, false, null)
        ));

        useCase.update("C0001", 101L, new WorkOverlapContractEngineerChangeCommand(
                1, "E1", "E2", "replacement", " Civil ", " Lead ", "2026-11-01", "2026-11-27",
                "Mechanical", "2026-11-28", "2026-12-31", "Support", false, null
        ));

        var command = ArgumentCaptor.forClass(WorkOverlapContractEngineerSaveCommand.class);
        verify(repository).update(eq(101L), eq("E1"), command.capture());
        assertThat(command.getValue().field()).isEqualTo("Mechanical");
        assertThat(command.getValue().participationType()).isEqualTo("Support");
        assertThat(command.getValue().participationDate()).isEqualTo("20261128");
        assertThat(command.getValue().participationEndDate()).isEqualTo("20261231");
        verify(repository).createHistory(new WorkOverlapContractEngineerHistorySaveCommand(
                "C0001", "E1", "E2", "replacement",
                new WorkOverlapContractEngineerParticipation("Civil", "Lead", "20261101", "20261127"),
                new WorkOverlapContractEngineerParticipation("Mechanical", "Support", "20261128", "20261231"),
                "actor"
        ));
    }

    @Test
    void rejectsInvalidEndDateBeforeSaving() {
        var command = new WorkOverlapContractEngineerCreateCommand(
                1, "E1", null, "2026-11-01", "2026-11-31", null, false, null
        );

        assertThatThrownBy(() -> useCase.create("C0001", command)).isInstanceOf(ApplicationException.class);
        verifyNoInteractions(repository, notifications);
    }

    private WorkOverlapContractEngineer engineer(String endDate) {
        return new WorkOverlapContractEngineer(101L, 1, "E1", null, null, null, "2026-11-01", endDate, null, false, null);
    }
}
