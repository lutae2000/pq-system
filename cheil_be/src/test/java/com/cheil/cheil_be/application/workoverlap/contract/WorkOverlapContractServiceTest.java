package com.cheil.cheil_be.application.workoverlap.contract;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.cheil.cheil_be.application.common.exception.ApplicationException;
import com.cheil.cheil_be.application.notice.port.in.BusinessNotificationUseCase;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContract;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractCommand;
import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapContractRepository;
import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapContractRepository.UpdateResult;
import java.time.Clock;
import java.util.Objects;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

class WorkOverlapContractServiceTest {
    private static final String MENU_PATH = "/work-overlap/contracts";
    private static final String CONTRACT_NO = "C0000001";
    private static final String DETAIL_PATH = MENU_PATH + "?contractNo=" + CONTRACT_NO;
    private static final WorkOverlapContractCommand COMMAND = new WorkOverlapContractCommand(
            null, null, null, true, "용역명", null, null, null, null, null, null, false, false, false, true, null);
    private static final WorkOverlapContract CONTRACT = new WorkOverlapContract(
            CONTRACT_NO, null, null, null, true, "용역명", null, null, null, null, null, null,
            null, null, null, false, false, false, true, null, null, null, null, null, null);

    private final WorkOverlapContractRepository repository = mock(WorkOverlapContractRepository.class);
    private final BusinessNotificationUseCase notifications = mock(BusinessNotificationUseCase.class);
    private final WorkOverlapContractService service = new WorkOverlapContractService(
            repository, notifications, mock(WorkOverlapRemainingDaysService.class), Clock.systemUTC());

    @Test
    void appliesDefaultSortToUnsortedRequests() {
        var requested = PageRequest.of(2, 25);
        var sorted = PageRequest.of(2, 25, Sort.by(
                Sort.Order.desc("constructionStartDate").nullsLast(), Sort.Order.asc("contractNo")));
        when(repository.findAll(any(), eq(sorted))).thenReturn(Page.empty(sorted));

        findAll(null, requested);

        verify(repository).findAll(argThat(search -> search.keyword() == null), eq(sorted));
    }

    @Test
    void respectsExplicitSortForFilteredRequests() {
        var requested = PageRequest.of(0, 25, Sort.by("serviceName"));
        when(repository.findAll(any(), eq(requested))).thenReturn(Page.empty(requested));

        findAll("계약", requested);

        verify(repository).findAll(argThat(search -> "%계약%".equals(search.keyword())), eq(requested));
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(booleans = {true, false})
    void appliesCemsRegistrationFilterToListAndSummary(Boolean registered) {
        var pageable = PageRequest.of(0, 25, Sort.by("contractNo"));
        when(repository.findAll(any(), eq(pageable))).thenReturn(Page.empty(pageable));

        service.findAll(null, null, null, null, null, null, null, null, registered, null, null, pageable);
        service.summary(null, null, null, null, null, null, null, null, registered, null, null);

        verify(repository).findAll(argThat(search -> Objects.equals(search.cemsRegistered(), registered)), eq(pageable));
        verify(repository).findAll(argThat(search -> Objects.equals(search.cemsRegistered(), registered)));
    }

    @Test
    void publishesAfterCreatingContract() {
        when(repository.nextContractNoSequenceValue()).thenReturn(1L);
        when(repository.create(CONTRACT_NO, COMMAND)).thenReturn(CONTRACT);

        service.create(COMMAND);

        verify(notifications).publish(DETAIL_PATH, "업무중복도 계약 등록", "용역명");
    }

    @Test
    void publishesAfterChangingContract() {
        when(repository.update(CONTRACT_NO, COMMAND)).thenReturn(Optional.of(new UpdateResult(CONTRACT, true)));

        service.update(CONTRACT_NO, COMMAND);

        verify(notifications).publish(DETAIL_PATH, "업무중복도 계약 수정", "용역명");
    }

    @Test
    void skipsNotificationWhenContractFieldsAreUnchanged() {
        when(repository.update(CONTRACT_NO, COMMAND)).thenReturn(Optional.of(new UpdateResult(CONTRACT, false)));

        service.update(CONTRACT_NO, COMMAND);

        verifyNoInteractions(notifications);
    }

    @Test
    void publishesAfterDeletingContract() {
        when(repository.delete(CONTRACT_NO)).thenReturn(Optional.of(CONTRACT));

        service.delete(CONTRACT_NO);

        verify(notifications).publish(MENU_PATH, "업무중복도 계약 삭제", "용역명");
    }

    @Test
    void skipsNotificationWhenContractIsMissing() {
        when(repository.delete(CONTRACT_NO)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.delete(CONTRACT_NO)).isInstanceOf(ApplicationException.class);
        verifyNoInteractions(notifications);
    }

    private void findAll(String keyword, Pageable pageable) {
        service.findAll(keyword, null, null, null, null, null, null, null, null, null, null, pageable);
    }
}
