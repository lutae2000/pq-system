package com.cheil.cheil_be.application.bidnotice.port.out;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import com.cheil.cheil_be.application.bidnotice.port.in.BidNoticeSearchCondition;
import com.cheil.cheil_be.application.bidnotice.model.BidNoticeCalendarRow;
import com.cheil.cheil_be.application.bidnotice.model.BidNoticeListRow;
import com.cheil.cheil_be.domain.bidnotice.BidNotice;

public interface BidNoticeRepository {


    Page<BidNoticeListRow> findAll(BidNoticeSearchCondition condition, Pageable pageable, String employeeNo);

    List<BidNoticeCalendarRow> findAllByCalendarDateBetween(LocalDate startDate, LocalDate endDate, String departmentCode);

    Optional<BidNotice> findByBidSeq(Long bidSeq);

    Optional<BidNoticeListRow> findWithClientNameByBidSeq(Long bidSeq);

    boolean existsByBidSeq(Long bidSeq);

    Long allocateBidSeq(int year);

    BidNotice saveNew(BidNotice bidNotice);

    BidNotice save(BidNotice bidNotice);

    void deleteByBidSeq(Long bidSeq);
}
