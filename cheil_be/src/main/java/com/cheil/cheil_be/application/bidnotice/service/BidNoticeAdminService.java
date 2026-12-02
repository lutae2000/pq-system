package com.cheil.cheil_be.application.bidnotice.service;

import com.cheil.cheil_be.application.common.validation.InputValues;
import com.cheil.cheil_be.application.bidnotice.model.SubmissionStatClient;
import com.cheil.cheil_be.application.bidnotice.port.out.SubmissionStatClientRepository;
import java.util.Objects;

import static com.cheil.cheil_be.application.common.validation.InputValues.requiredPositive;
import static com.cheil.cheil_be.common.text.StringValues.optional;
import static com.cheil.cheil_be.application.common.validation.InputValues.requiredText;
import static com.cheil.cheil_be.application.common.validation.InputValues.validateMaxLength;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cheil.cheil_be.application.common.exception.ApplicationException;
import com.cheil.cheil_be.application.common.port.out.AuthenticatedAccountPort;
import com.cheil.cheil_be.application.common.port.out.CurrentActorPort;
import com.cheil.cheil_be.common.text.StringValues;
import com.cheil.cheil_be.application.bidnotice.port.in.BidNoticeSearchCondition;
import com.cheil.cheil_be.application.bidnotice.port.in.BidNoticeAdminUseCase;
import com.cheil.cheil_be.application.bidnotice.port.in.BidNoticeUpsertCommand;
import com.cheil.cheil_be.application.bidnotice.port.out.BidNoticeRepository;
import com.cheil.cheil_be.application.bidnotice.port.out.BidNoticeAttachmentRepository;
import com.cheil.cheil_be.application.bidnotice.model.BidNoticeListRow;
import com.cheil.cheil_be.domain.bidnotice.BidNotice;

@Service
@RequiredArgsConstructor
public class BidNoticeAdminService implements BidNoticeAdminUseCase {

    private static final int CODE_MAX_LENGTH = 50;
    private static final int PROJECT_NAME_MAX_LENGTH = 500;
    private static final int ORDER_CLIENT_MAX_LENGTH = 300;
    private static final int PRIME_CONTRACTOR_MAX_LENGTH = 300;
    private static final int REMARK_MAX_LENGTH = 2000;
    private static final int AUDIT_ID_MAX_LENGTH = 100;

    private final BidNoticeRepository bidNoticeRepository;
    private final SubmissionStatClientRepository submissionStatClientRepository;
    private final BidNoticeAttachmentRepository bidNoticeAttachmentRepository;
    private final CurrentActorPort currentActorPort;
    private final AuthenticatedAccountPort authenticatedAccount;
    private final Clock clock;

    @Transactional(readOnly = true)
    public Page<BidNoticeListRow> findAll(BidNoticeSearchCondition condition, Pageable pageable) {
        return bidNoticeRepository.findAll(condition, pageable, authenticatedAccount.authenticatedEmployeeNo().orElse(null));
    }

    @Transactional(readOnly = true)
    public BidNotice findByBidSeq(Long bidSeq) {
        return bidNoticeRepository.findByBidSeq(requiredPositive(bidSeq, "bidSeq"))
                .orElseThrow(() -> ApplicationException.notFound("공고문을 찾을 수 없습니다."));
    }

    @Transactional(readOnly = true)
    public BidNoticeListRow findDetailByBidSeq(Long bidSeq) {
        return bidNoticeRepository.findWithClientNameByBidSeq(requiredPositive(bidSeq, "bidSeq"))
                .orElseThrow(() -> ApplicationException.notFound("공고문을 찾을 수 없습니다."));
    }

    @Transactional
    public BidNotice create(BidNoticeUpsertCommand command) {
        NormalizedBidNotice normalized = normalize(command, null);
        Long bidSeq = normalized.bidSeq();
        if (bidSeq == null) {
            bidSeq = bidNoticeRepository.allocateBidSeq(LocalDate.now(clock).getYear());
        } else if (bidNoticeRepository.existsByBidSeq(bidSeq)) {
            throw ApplicationException.conflict("이미 등록된 공고문 번호입니다.");
        }

        Instant now = Instant.now(clock);
        return bidNoticeRepository.saveNew(toDomain(normalized, bidSeq, now, normalized.createdId(), now, normalized.lastChangedId()));
    }

    @Transactional
    public BidNotice update(Long bidSeq, BidNoticeUpsertCommand command) {
        BidNotice existing = findByBidSeq(bidSeq);
        NormalizedBidNotice normalized = normalize(command, existing);
        if (!bidSeq.equals(normalized.bidSeq())) {
            throw ApplicationException.badRequest("공고문 번호는 수정할 수 없습니다.");
        }

        Instant now = Instant.now(clock);
        return bidNoticeRepository.save(toDomain(normalized, bidSeq, existing.createdAt(), existing.createdId(), now, normalized.lastChangedId()));
    }

    @Transactional
    public void delete(Long bidSeq) {
        findByBidSeq(bidSeq);
        Long requiredBidSeq = requiredPositive(bidSeq, "bidSeq");
        bidNoticeAttachmentRepository.deleteAllByBidSeq(requiredBidSeq);
        bidNoticeRepository.deleteByBidSeq(requiredBidSeq);
    }

    private NormalizedBidNotice normalize(BidNoticeUpsertCommand command, BidNotice existing) {
        if (command == null) {
            throw ApplicationException.badRequest("공고문 요청 본문이 필요합니다.");
        }

        String projectName = requiredText(command.projectName(), "projectName");
        String participateYn = StringValues.normalize(command.participateYn());
        if (participateYn.isEmpty()) {
            throw ApplicationException.badRequest("최종 참여 여부는 필수입니다.");
        }
        String actor = currentActorPort.currentActor();
        String createdId = existing == null ? actor : existing.createdId();
        String lastChangedId = actor;
        Long bidSeq = existing == null ? command.bidSeq() : existing.bidSeq();

        NormalizedBidNotice normalized = new NormalizedBidNotice(
                bidSeq,
                StringValues.normalize(command.departmentCode()),
                projectName,
                StringValues.normalize(command.orderClient()),
                command.designAmt(),
                StringValues.normalize(command.bidType()),
                StringValues.normalize(command.bidMethod()),
                command.announceDate(),
                command.pqRegistDate(),
                command.pqSubmitDate(),
                StringValues.normalize(command.orderMethod()),
                command.bidDate(),
                command.interviewDate(),
                StringValues.normalize(command.bidSuccessYn()),
                StringValues.normalize(command.pqDecideEmpno()),
                command.pqDecideDate(),
                StringValues.normalize(command.superDecideEmpno()),
                participateYn,
                StringValues.normalize(command.businessType()),
                command.bidSubmissionDate(),
                command.bidClosingDate(),
                StringValues.normalize(command.fieldOfWorkCode()),
                StringValues.normalize(command.scopeOfWorkCode()),
                StringValues.normalize(command.reasonOfAbsenceCode()),
                command.siteBriefingDate(),
                command.tpSubmitDate(),
                StringValues.normalize(command.tpPassYn()),
                StringValues.normalize(command.primeContractor()),
                StringValues.normalize(command.remark()),
                resolveSubmissionStatClientCode(command.submissionStatClientCode(), existing),
                normalizeYn(command.refmatYn()),
                optional(command.g2bBidNtceNo(), existing == null ? null : existing.g2bBidNtceNo()),
                optional(command.g2bBidNtceOrd(), existing == null ? null : existing.g2bBidNtceOrd()),
                createdId,
                lastChangedId
        );
        validateLengths(normalized);
        return normalized;
    }

    private String resolveSubmissionStatClientCode(String requestedCode, BidNotice existing) {
        String currentCode = existing == null ? null : existing.submissionStatClientCode();
        // An omitted field preserves the mapping for older clients. A blank value clears it.
        if (requestedCode == null) {
            return currentCode;
        }
        String code = InputValues.optionalText(requestedCode, SubmissionStatClient.CODE_MAX_LENGTH, "제출현황 통계 발주처 코드");
        if (code != null && !Objects.equals(code, currentCode) && !submissionStatClientRepository.reserveEnabledCode(code)) {
            throw ApplicationException.badRequest("사용 중인 제출현황 통계 발주처를 선택해 주세요.");
        }
        return code;
    }

    private String normalizeYn(String value) {
        String normalized = StringValues.normalize(value).toUpperCase();
        if (normalized.isEmpty() || "Y".equals(normalized) || "N".equals(normalized)) {
            return normalized;
        }
        throw ApplicationException.badRequest("YN 값은 Y 또는 N만 입력할 수 있습니다.");
    }

    private void validateLengths(NormalizedBidNotice value) {
        validateMaxLength(value.departmentCode(), CODE_MAX_LENGTH, "departmentCode");
        validateMaxLength(value.projectName(), PROJECT_NAME_MAX_LENGTH, "projectName");
        validateMaxLength(value.orderClient(), ORDER_CLIENT_MAX_LENGTH, "orderClient");
        validateMaxLength(value.bidType(), CODE_MAX_LENGTH, "bidType");
        validateMaxLength(value.bidMethod(), CODE_MAX_LENGTH, "bidMethod");
        validateMaxLength(value.orderMethod(), CODE_MAX_LENGTH, "orderMethod");
        validateMaxLength(value.bidSuccessYn(), 1, "bidSuccessYn");
        validateMaxLength(value.pqDecideEmpno(), CODE_MAX_LENGTH, "pqDecideEmpno");
        validateMaxLength(value.superDecideEmpno(), CODE_MAX_LENGTH, "superDecideEmpno");
        validateMaxLength(value.participateYn(), 1, "participateYn");
        validateMaxLength(value.businessType(), CODE_MAX_LENGTH, "businessType");
        validateMaxLength(value.fieldOfWorkCode(), CODE_MAX_LENGTH, "fieldOfWorkCode");
        validateMaxLength(value.scopeOfWorkCode(), CODE_MAX_LENGTH, "scopeOfWorkCode");
        validateMaxLength(value.reasonOfAbsenceCode(), CODE_MAX_LENGTH, "reasonOfAbsenceCode");
        validateMaxLength(value.tpPassYn(), 1, "tpPassYn");
        validateMaxLength(value.primeContractor(), PRIME_CONTRACTOR_MAX_LENGTH, "primeContractor");
        validateMaxLength(value.remark(), REMARK_MAX_LENGTH, "remark");
        validateMaxLength(value.refmatYn(), 1, "refmatYn");
        validateMaxLength(value.g2bBidNtceNo(), 100, "g2bBidNtceNo");
        validateMaxLength(value.g2bBidNtceOrd(), 20, "g2bBidNtceOrd");
        validateMaxLength(value.createdId(), AUDIT_ID_MAX_LENGTH, "createdId");
        validateMaxLength(value.lastChangedId(), AUDIT_ID_MAX_LENGTH, "lastChangedId");
    }

    private BidNotice toDomain(NormalizedBidNotice normalized, Long bidSeq, Instant createdAt, String createdId, Instant lastChangedAt, String lastChangedId) {
        return new BidNotice(
                bidSeq,
                normalized.departmentCode(),
                normalized.projectName(),
                normalized.orderClient(),
                normalized.designAmt(),
                normalized.bidType(),
                normalized.bidMethod(),
                normalized.announceDate(),
                normalized.pqRegistDate(),
                normalized.pqSubmitDate(),
                normalized.orderMethod(),
                normalized.bidDate(),
                normalized.interviewDate(),
                normalized.bidSuccessYn(),
                normalized.pqDecideEmpno(),
                normalized.pqDecideDate(),
                normalized.superDecideEmpno(),
                normalized.participateYn(),
                normalized.businessType(),
                normalized.bidSubmissionDate(),
                normalized.bidClosingDate(),
                normalized.fieldOfWorkCode(),
                normalized.scopeOfWorkCode(),
                normalized.reasonOfAbsenceCode(),
                normalized.siteBriefingDate(),
                normalized.tpSubmitDate(),
                normalized.tpPassYn(),
                normalized.primeContractor(),
                normalized.remark(),
                normalized.submissionStatClientCode(),
                normalized.refmatYn(),
                normalized.g2bBidNtceNo(),
                normalized.g2bBidNtceOrd(),
                createdAt,
                createdId,
                lastChangedAt,
                lastChangedId
        );
    }


    private record NormalizedBidNotice(
            Long bidSeq,
            String departmentCode,
            String projectName,
            String orderClient,
            java.math.BigDecimal designAmt,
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
            String submissionStatClientCode,
            String refmatYn,
            String g2bBidNtceNo,
            String g2bBidNtceOrd,
            String createdId,
            String lastChangedId
    ) {
    }
}
