package com.cheil.cheil_be.application.bidnotice.service;

import static com.cheil.cheil_be.application.common.validation.InputValues.integerRange;
import static com.cheil.cheil_be.application.common.validation.InputValues.optionalText;

import com.cheil.cheil_be.application.bidnotice.model.BidNoticeClientSubmissionCount;
import com.cheil.cheil_be.application.bidnotice.model.BidNoticeClientSubmissionQuery;
import com.cheil.cheil_be.application.bidnotice.model.BidNoticeSubmissionCount;
import com.cheil.cheil_be.application.bidnotice.model.BidNoticeSubmissionDetail;
import com.cheil.cheil_be.application.bidnotice.model.BidNoticeSubmissionDetailQuery;
import com.cheil.cheil_be.application.bidnotice.port.in.BidNoticeSubmissionStatusUseCase;
import com.cheil.cheil_be.application.bidnotice.port.out.BidNoticeSubmissionRepository;
import com.cheil.cheil_be.application.common.exception.ApplicationException;
import java.util.List;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class BidNoticeSubmissionStatusService implements BidNoticeSubmissionStatusUseCase {
    private static final int COMPARISON_YEARS = 5;
    private static final int MIN_BASE_YEAR = 1900;
    private static final int MAX_YEAR = 9999;
    private static final List<String> CLIENT_ORDER_METHODS = List.of(
            "FAD", "FAI", "FAL", "FAA", "FAN", "FAK", "FAM", "FAO", "FAP", "FAJ");

    private final BidNoticeSubmissionRepository repository;

    @Override
    @Transactional(readOnly = true)
    public List<BidNoticeSubmissionCount> findByDepartmentAndYear(int year, int throughMonth) {
        integerRange(year, MIN_BASE_YEAR, MAX_YEAR, "year");
        integerRange(throughMonth, 1, 12, "throughMonth");
        return repository.countByDepartmentAndYear(year - COMPARISON_YEARS, year, throughMonth);
    }

    @Override
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Page<BidNoticeSubmissionDetail> findDetails(BidNoticeSubmissionDetailQuery query, Pageable pageable) {
        integerRange(query.lastYear(), MIN_BASE_YEAR - COMPARISON_YEARS, MAX_YEAR, "lastYear");
        integerRange(query.firstYear(), Math.max(MIN_BASE_YEAR - COMPARISON_YEARS, query.lastYear() - COMPARISON_YEARS),
                query.lastYear(), "firstYear");
        integerRange(query.throughMonth(), 1, 12, "throughMonth");
        integerRange(query.fromMonth(), 1, query.throughMonth(), "fromMonth");
        if (query.client() != null) {
            var client = query.client();
            var regions = filterValues(client.regions(), "regions");
            query = new BidNoticeSubmissionDetailQuery(query.firstYear(), query.lastYear(), query.fromMonth(),
                    query.throughMonth(), query.departmentCode(), query.allDepartments(),
                    new BidNoticeSubmissionDetailQuery.ClientScope(
                            optionalText(client.code(), 300, "clientCode"), client.allClients(), regions,
                            filterValues(client.departmentCodes(), "departmentCodes"),
                            clientOrderMethods(client.orderMethods()), filterValues(client.clientCodes(), "clientCodes")));
        }
        return repository.findDetails(query, pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public List<BidNoticeClientSubmissionCount> findByClient(BidNoticeClientSubmissionQuery query) {
        integerRange(query.year(), MIN_BASE_YEAR, MAX_YEAR, "year");
        return repository.countByClient(new BidNoticeClientSubmissionQuery(
                query.year(), filterValues(query.departmentCodes(), "departmentCodes"),
                filterValues(query.regions(), "regions"), clientOrderMethods(query.orderMethods()),
                filterValues(query.clientCodes(), "clientCodes")));
    }

    private static List<String> clientOrderMethods(List<String> values) {
        var selected = validateClientOrderMethods(values);
        return selected.isEmpty() ? CLIENT_ORDER_METHODS : selected;
    }

    @Override
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Page<BidNoticeSubmissionDetail> findClientExportRows(BidNoticeClientSubmissionQuery query, Pageable pageable) {
        integerRange(query.year(), MIN_BASE_YEAR, MAX_YEAR, "year");
        return repository.findClientExportRows(new BidNoticeClientSubmissionQuery(
                query.year(), filterValues(query.departmentCodes(), "departmentCodes"),
                filterValues(query.regions(), "regions"), validateClientOrderMethods(query.orderMethods()),
                filterValues(query.clientCodes(), "clientCodes")), pageable);
    }

    private static List<String> validateClientOrderMethods(List<String> values) {
        var selected = filterValues(values, "orderMethods");
        if (!CLIENT_ORDER_METHODS.containsAll(selected)) {
            throw ApplicationException.badRequest("발주처별 제출 현황에서 조회할 수 없는 발주방식입니다.");
        }
        return selected;
    }

    private static List<String> filterValues(List<String> values, String field) {
        return values == null ? List.of() : values.stream()
                .map(value -> optionalText(value, 50, field))
                .filter(Objects::nonNull)
                .distinct()
                .toList();
    }
}
