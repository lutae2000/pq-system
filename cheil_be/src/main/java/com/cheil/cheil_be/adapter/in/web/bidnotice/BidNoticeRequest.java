package com.cheil.cheil_be.adapter.in.web.bidnotice;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import com.cheil.cheil_be.application.bidnotice.model.SubmissionStatClient;
import com.cheil.cheil_be.application.bidnotice.port.in.BidNoticeUpsertCommand;
import jakarta.validation.constraints.Size;

/**
 * 공고문 생성/수정 요청 DTO이다.
 *
 * <p>날짜는 JSON에서 yyyy-MM-dd 형식으로 전달받는다.
 * bidSeq는 신규 등록 시 생략하면 DB에서 자동 채번되고, 기존 데이터 이관처럼
 * 순번을 보존해야 하는 경우에는 값 전달을 허용한다.</p>
 */
public record BidNoticeRequest(
        Long bidSeq,
        String departmentCode,
        String projectName,
        String orderClient,
        BigDecimal designAmt,
        String bidType,
        String bidMethod,
        LocalDate announceDate,
        LocalDateTime pqRegistDate,
        LocalDateTime pqSubmitDate,
        String orderMethod,
        LocalDateTime bidDate,
        LocalDate interviewDate,
        String bidSuccessYn,
        String pqDecideEmpno,
        LocalDate pqDecideDate,
        String superDecideEmpno,
        String participateYn,
        String businessType,
        LocalDateTime bidSubmissionDate,
        LocalDateTime bidClosingDate,
        String fieldOfWorkCode,
        String scopeOfWorkCode,
        String reasonOfAbsenceCode,
        LocalDateTime siteBriefingDate,
        LocalDateTime tpSubmitDate,
        String tpPassYn,
        String primeContractor,
        String remark,
        @Size(max = SubmissionStatClient.CODE_MAX_LENGTH)
        String submissionStatClientCode,
        String refmatYn,
        String g2bBidNtceNo,
        String g2bBidNtceOrd,
        String createdId,
        String lastChangedId
) {

    BidNoticeUpsertCommand toCommand() {
        return new BidNoticeUpsertCommand(
                bidSeq,
                departmentCode,
                projectName,
                orderClient,
                designAmt,
                bidType,
                bidMethod,
                announceDate,
                pqRegistDate,
                pqSubmitDate,
                orderMethod,
                bidDate,
                interviewDate,
                bidSuccessYn,
                pqDecideEmpno,
                pqDecideDate,
                superDecideEmpno,
                participateYn,
                businessType,
                bidSubmissionDate,
                bidClosingDate,
                fieldOfWorkCode,
                scopeOfWorkCode,
                reasonOfAbsenceCode,
                siteBriefingDate,
                tpSubmitDate,
                tpPassYn,
                primeContractor,
                remark,
                submissionStatClientCode,
                refmatYn,
                g2bBidNtceNo,
                g2bBidNtceOrd,
                createdId,
                lastChangedId
        );
    }
}
