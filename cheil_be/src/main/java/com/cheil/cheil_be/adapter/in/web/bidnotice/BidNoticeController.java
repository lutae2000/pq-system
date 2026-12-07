package com.cheil.cheil_be.adapter.in.web.bidnotice;

import jakarta.validation.Valid;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.cheil.cheil_be.application.bidnotice.port.in.BidNoticeAdminUseCase;
import com.cheil.cheil_be.application.bidnotice.model.BidNoticeListRow;
import com.cheil.cheil_be.application.bidnotice.port.in.BidNoticeSearchCondition;
import com.cheil.cheil_be.common.paging.PageRequests;
import com.cheil.cheil_be.common.web.PageResponse;
import com.cheil.cheil_be.domain.bidnotice.BidNotice;

/** 입찰공고의 조회, 등록, 수정, 삭제를 제공하는 API다. */
@RestController
@RequiredArgsConstructor
public class BidNoticeController {

    private static final DateTimeFormatter COMPACT_DATE_FORMAT = DateTimeFormatter.BASIC_ISO_DATE;

    private final BidNoticeAdminUseCase bidNoticeAdminUseCase;
    private final BidNoticeResponseMapper bidNoticeResponseMapper;

    /**
     * 입찰공고 목록을 조회한다.
     */
    @GetMapping("/pq/bid-notice")
    public ResponseEntity<PageResponse<BidNoticeResponse>> list(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String orderClient,
            @RequestParam(required = false) String orderMethod,
            @RequestParam(required = false) String remark,
            @RequestParam(required = false) String departmentCode,
            @RequestParam(required = false) String superDecideEmpno,
            @RequestParam(required = false) String bidType,
            @RequestParam(required = false) String bidMethod,
            @RequestParam(required = false) String businessType,
            @RequestParam(required = false) String fieldOfWorkCode,
            @RequestParam(required = false) String scopeOfWorkCode,
            @RequestParam(required = false) String bidClosingDateFrom,
            @RequestParam(required = false) String bidClosingDateTo,
            @RequestParam(required = false) String bidDateFrom,
            @RequestParam(required = false) String bidDateTo,
            @RequestParam(required = false) String pqSubmitDateFrom,
            @RequestParam(required = false) String pqSubmitDateTo,
            @RequestParam(required = false) String bidSuccessYn,
            @RequestParam(required = false) List<String> participationStatuses,
            @PageableDefault(size = 20) Pageable pageable
    ) {
        BidNoticeResponseMapper.BidNoticeResponseLookup lookup = bidNoticeResponseMapper.snapshotForList();
        Page<BidNoticeListRow> result = bidNoticeAdminUseCase.findAll(
                new BidNoticeSearchCondition(
                        keyword,
                        orderClient,
                        orderMethod,
                        remark,
                        departmentCode,
                        superDecideEmpno,
                        bidType,
                        bidMethod,
                        businessType,
                        fieldOfWorkCode,
                        scopeOfWorkCode,
                        parseDate(bidClosingDateFrom),
                        parseDate(bidClosingDateTo),
                        parseDate(bidDateFrom),
                        parseDate(bidDateTo),
                        parseDate(pqSubmitDateFrom),
                        parseDate(pqSubmitDateTo),
                        bidSuccessYn,
                        participationStatuses
                ),
                PageRequests.of(pageable)
        );
        return ResponseEntity.ok(PageResponse.from(result, bidNotice -> bidNoticeResponseMapper.toResponse(bidNotice, lookup)));
    }

    private LocalDate parseDate(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String normalized = value.trim();
        return normalized.matches("\\d{8}")
                ? LocalDate.parse(normalized, COMPACT_DATE_FORMAT)
                : LocalDate.parse(normalized);
    }

    /**
     * 입찰공고 단건을 조회한다.
     */
    @GetMapping("/pq/bid-notice/{bidSeq}")
    public ResponseEntity<BidNoticeResponse> get(@PathVariable Long bidSeq) {
        BidNoticeResponseMapper.BidNoticeResponseLookup lookup = bidNoticeResponseMapper.snapshotForList();
        return ResponseEntity.ok(bidNoticeResponseMapper.toResponse(bidNoticeAdminUseCase.findDetailByBidSeq(bidSeq), lookup));
    }

    /**
     * 입찰공고를 신규 등록한다.
     */
    @PostMapping("/pq/bid-notice")
    public ResponseEntity<BidNoticeResponse> create(@Valid @RequestBody BidNoticeRequest request) {
        return ResponseEntity.ok(bidNoticeResponseMapper.toResponse(bidNoticeAdminUseCase.create(request.toCommand())));
    }

    /**
     * 기존 입찰공고를 수정한다.
     */
    @PutMapping("/pq/bid-notice/{bidSeq}")
    public ResponseEntity<BidNoticeResponse> update(
            @PathVariable Long bidSeq,
            @Valid @RequestBody BidNoticeRequest request
    ) {
        return ResponseEntity.ok(bidNoticeResponseMapper.toResponse(bidNoticeAdminUseCase.update(bidSeq, request.toCommand())));
    }

    /**
     * 입찰공고를 삭제한다.
     */
    @DeleteMapping("/pq/bid-notice/{bidSeq}")
    public ResponseEntity<Void> delete(@PathVariable Long bidSeq) {
        bidNoticeAdminUseCase.delete(bidSeq);
        return ResponseEntity.noContent().build();
    }

}
