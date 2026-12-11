package com.cheil.cheil_be.application.bidnotice.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.cheil.cheil_be.application.bidnotice.model.BidNoticeClientSubmissionCount;
import com.cheil.cheil_be.application.bidnotice.model.BidNoticeClientSubmissionQuery;
import com.cheil.cheil_be.application.bidnotice.model.BidNoticeSubmissionCount;
import com.cheil.cheil_be.application.bidnotice.model.BidNoticeSubmissionDetailQuery;
import com.cheil.cheil_be.application.bidnotice.port.out.BidNoticeSubmissionRepository;
import com.cheil.cheil_be.application.common.exception.ApplicationException;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class BidNoticeSubmissionStatusServiceTest {
    private static final List<String> EXPECTED_DEFAULT_METHODS = List.of(
            "FAD", "FAI", "FAL", "FAA", "FAN", "FAK", "FAM", "FAO", "FAP", "FAJ");

    private final BidNoticeSubmissionRepository repository = mock(BidNoticeSubmissionRepository.class);
    private final BidNoticeSubmissionStatusService service = new BidNoticeSubmissionStatusService(repository);

    @Test
    void normalizesMultipleFiltersForClientSubmissionCounts() {
        var input = new BidNoticeClientSubmissionQuery(
                2026, List.of(" D01 ", "D01", "D02"), List.of("서울", " "), null, List.of(" C01 ", "C01", " "));
        var normalized = new BidNoticeClientSubmissionQuery(
                2026, List.of("D01", "D02"), List.of("서울"), EXPECTED_DEFAULT_METHODS, List.of("C01"));
        var counts = List.of(new BidNoticeClientSubmissionCount(
                "C01", "한국도로공사", "D01", 3, new BigDecimal("123.45"), false, false));
        when(repository.countByClient(normalized)).thenReturn(counts);

        assertThat(service.findByClient(input)).isEqualTo(counts);
    }

    @Test
    void usesTheSameDefaultMethodsForClientDetails() {
        var request = new BidNoticeSubmissionDetailQuery(2026, 2026, 1, 12, null, true,
                new BidNoticeSubmissionDetailQuery.ClientScope("C01", false, List.of(), List.of(), List.of(), null));
        var normalized = new BidNoticeSubmissionDetailQuery(2026, 2026, 1, 12, null, true,
                new BidNoticeSubmissionDetailQuery.ClientScope(
                        "C01", false, List.of(), List.of(), EXPECTED_DEFAULT_METHODS, List.of()));
        var page = PageRequest.of(0, 25);
        when(repository.findDetails(normalized, page)).thenReturn(Page.empty(page));

        assertThat(service.findDetails(request, page).getPageable()).isEqualTo(page);
    }

    @Test
    void exportsAllParticipationMethodsWhenNoOrderMethodIsSelected() {
        var request = new BidNoticeClientSubmissionQuery(2026, null, null, null, null);
        var normalized = new BidNoticeClientSubmissionQuery(2026, List.of(), List.of(), List.of(), List.of());
        var page = PageRequest.of(0, 25);
        when(repository.findClientExportRows(normalized, page)).thenReturn(Page.empty(page));

        assertThat(service.findClientExportRows(request, page).getPageable()).isEqualTo(page);
    }

    @Test
    void rejectsUnsupportedClientOrderMethodsBeforeQuerying() {
        var input = new BidNoticeClientSubmissionQuery(2026, List.of(), List.of(), List.of("FAD", "FAB"), List.of());
        assertThatThrownBy(() -> service.findByClient(input)).isInstanceOf(ApplicationException.class);
        verifyNoInteractions(repository);
    }

    @Test
    void queriesTheSelectedYearAndFivePreviousYearsUsingTheSameCutoffMonth() {
        var counts = List.of(new BidNoticeSubmissionCount("D1", 2026, 20, 3, false),
                new BidNoticeSubmissionCount(null, 2026, 20, 3, true));
        when(repository.countByDepartmentAndYear(2021, 2026, 10)).thenReturn(counts);

        assertThat(service.findByDepartmentAndYear(2026, 10)).isEqualTo(counts);
    }

    @Test
    void passesDepartmentAndPeriodForTheSelectedCell() {
        var query = new BidNoticeSubmissionDetailQuery(2021, 2026, 6, 6, null, false);
        var page = PageRequest.of(1, 25);
        when(repository.findDetails(query, page)).thenReturn(Page.empty(page));

        assertThat(service.findDetails(query, page).getPageable()).isEqualTo(page);
    }

    @ParameterizedTest
    @CsvSource({"2020, 2026, 1, 6", "2027, 2026, 1, 6", "2026, 2026, 7, 6", "2026, 2026, 1, 13"})
    void rejectsInvalidDetailPeriods(int firstYear, int lastYear, int fromMonth, int throughMonth) {
        var query = new BidNoticeSubmissionDetailQuery(firstYear, lastYear, fromMonth, throughMonth, null, true);
        assertThatThrownBy(() -> service.findDetails(query, PageRequest.of(0, 25)))
                .isInstanceOf(ApplicationException.class);
        verifyNoInteractions(repository);
    }

    @ParameterizedTest
    @CsvSource({"1899, 12", "10000, 12", "2026, 0", "2026, 13"})
    void rejectsInvalidFiltersBeforeQuerying(int year, int throughMonth) {
        assertThatThrownBy(() -> service.findByDepartmentAndYear(year, throughMonth))
                .isInstanceOf(ApplicationException.class);
        verifyNoInteractions(repository);
    }
}
