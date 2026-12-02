package com.cheil.cheil_be.application.workoverlap.contract;

import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cheil.cheil_be.adapter.out.persistence.workoverlap.contract.WorkOverlapContractEntity;
import com.cheil.cheil_be.adapter.out.persistence.workoverlap.contract.WorkOverlapContractJpaRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentMatchers;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.jdbc.core.simple.JdbcClient;

class WorkOverlapContractServiceTest {
    private final WorkOverlapContractJpaRepository repository = mock(WorkOverlapContractJpaRepository.class);
    private final WorkOverlapContractService service = new WorkOverlapContractService(
            repository, mock(JdbcClient.class), mock(WorkOverlapRemainingDaysService.class));

    @Test
    void appliesDefaultSortToUnsortedRequests() {
        var requested = PageRequest.of(2, 25);
        var sorted = PageRequest.of(2, 25, Sort.by(
                Sort.Order.desc("constructionStartDate").nullsLast(), Sort.Order.asc("contractNo")));
        when(repository.findAll(sorted)).thenReturn(Page.empty(sorted));

        findAll(null, requested);

        verify(repository).findAll(sorted);
    }

    @Test
    void respectsExplicitSortForFilteredRequests() {
        var requested = PageRequest.of(0, 25, Sort.by("serviceName"));
        when(repository.findAll(ArgumentMatchers.<Specification<WorkOverlapContractEntity>>any(), eq(requested)))
                .thenReturn(Page.empty(requested));

        findAll("계약", requested);

        verify(repository).findAll(ArgumentMatchers.<Specification<WorkOverlapContractEntity>>any(), eq(requested));
    }

    private void findAll(String keyword, Pageable pageable) {
        service.findAll(keyword, null, null, null, null, null, null, null, null, null, null, pageable);
    }
}
