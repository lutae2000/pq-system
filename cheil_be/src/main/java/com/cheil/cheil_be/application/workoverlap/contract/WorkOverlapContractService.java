package com.cheil.cheil_be.application.workoverlap.contract;

import static com.cheil.cheil_be.application.common.exception.ApplicationException.badRequest;
import static com.cheil.cheil_be.application.common.exception.ApplicationException.notFound;
import static com.cheil.cheil_be.application.common.validation.InputValues.nonNegative;
import static com.cheil.cheil_be.common.text.StringValues.trimToNull;

import com.cheil.cheil_be.application.common.exception.ApplicationException;
import com.cheil.cheil_be.application.common.validation.InputValues;
import com.cheil.cheil_be.application.notice.port.in.BusinessNotificationUseCase;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContract;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractCommand;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractSearch;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractSummary;
import com.cheil.cheil_be.application.workoverlap.contract.port.in.WorkOverlapContractUseCase;
import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapContractRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 업무중복도 계약의 본문과 계약별 요약을 조회하고 관리하는 서비스. */
@Service
@RequiredArgsConstructor
public class WorkOverlapContractService implements WorkOverlapContractUseCase {

    private static final int CONTRACT_NO_MAX_LENGTH = 8;
    private static final int SHORT_TEXT_MAX_LENGTH = 100;
    private static final int CLIENT_NAME_MAX_LENGTH = 300;
    private static final int SERVICE_NAME_MAX_LENGTH = 500;
    private static final int REMARK_MAX_LENGTH = 1000;
    private static final DateTimeFormatter BASIC_DATE_FORMATTER = DateTimeFormatter.BASIC_ISO_DATE;
    private static final Sort DEFAULT_CONTRACT_SORT = Sort.by(
            Sort.Order.desc("constructionStartDate").nullsLast(),
            Sort.Order.asc("contractNo")
    );

    private final WorkOverlapContractRepository repository;
    private final BusinessNotificationUseCase notifications;
    private final WorkOverlapRemainingDaysService remainingDays;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public Page<WorkOverlapContract> findAll(
            String keyword,
            String serviceType,
            String clientName,
            String engineerName,
            String constructionStartDateFrom,
            String constructionStartDateTo,
            Boolean performanceCertification,
            Boolean participateListDocument,
            Boolean cemsRegistered,
            String status,
            String referenceDate,
            Pageable pageable
    ) {
        Pageable contractPageable = pageable;
        if (pageable.getSort().isUnsorted()) {
            contractPageable = pageable.isPaged()
                    ? PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), DEFAULT_CONTRACT_SORT)
                    : Pageable.unpaged(DEFAULT_CONTRACT_SORT);
        }
        var search = normalizeSearch(keyword, serviceType, clientName, engineerName, constructionStartDateFrom,
                constructionStartDateTo, performanceCertification, participateListDocument, cemsRegistered, status, referenceDate);
        return withRemainingDays(repository.findAll(search, contractPageable));
    }

    private Page<WorkOverlapContract> withRemainingDays(Page<WorkOverlapContract> contracts) {
        var days = remainingDays.forContracts(contracts.stream().map(WorkOverlapContract::contractNo).toList());
        return contracts.map(contract -> contract.withRemainDate(days.get(contract.contractNo())));
    }

    @Override
    @Transactional(readOnly = true)
    public WorkOverlapContractSummary summary(
            String keyword,
            String serviceType,
            String clientName,
            String engineerName,
            String constructionStartDateFrom,
            String constructionStartDateTo,
            Boolean performanceCertification,
            Boolean participateListDocument,
            Boolean cemsRegistered,
            String status,
            String referenceDate
    ) {
        var search = normalizeSearch(keyword, serviceType, clientName, engineerName, constructionStartDateFrom,
                constructionStartDateTo, performanceCertification, participateListDocument, cemsRegistered, status, referenceDate);
        List<WorkOverlapContract> contracts = repository.findAll(search);

        long progressCount = 0L;
        long completedCount = 0L;
        long stoppedCount = 0L;
        long processedCount = 0L;
        long unprocessedCount = 0L;
        BigDecimal contractAmount = BigDecimal.ZERO;

        for (WorkOverlapContract entity : contracts) {
            boolean stopped = isBetweenDates(search.referenceDate(), entity.constructionStopFromDate(), entity.constructionStopToDate());
            boolean completed = entity.constructionCompleteDate() != null && search.referenceDate().compareTo(entity.constructionCompleteDate()) > 0;
            boolean processed = entity.performanceCertification()
                    && entity.participateListDocument()
                    && entity.cemsConfirm();

            if (stopped) {
                stoppedCount++;
            } else if (completed) {
                completedCount++;
            } else {
                progressCount++;
            }

            if (processed) {
                processedCount++;
            } else {
                unprocessedCount++;
            }

            if (entity.contractAmount() != null) {
                contractAmount = contractAmount.add(entity.contractAmount());
            }
        }

        return new WorkOverlapContractSummary(
                progressCount,
                completedCount,
                stoppedCount,
                processedCount,
                unprocessedCount,
                contracts.size(),
                contractAmount
        );
    }

    @Override
    @Transactional(readOnly = true)
    public WorkOverlapContract findByContractNo(String contractNo) {
        return withRemainingDays(findContract(contractNo));
    }

    @Override
    @Transactional(readOnly = true)
    public void requireContract(String contractNo) {
        findContract(contractNo);
    }

    @Override
    @Transactional
    public WorkOverlapContract create(WorkOverlapContractCommand request) {
        var command = normalize(request);
        var saved = repository.create(generateContractNo(), command);
        notifyChange(saved, "등록", WorkOverlapContractNoticeTarget.detail(saved.contractNo()));
        return withRemainingDays(saved);
    }

    @Override
    @Transactional
    public WorkOverlapContract update(String contractNo, WorkOverlapContractCommand request) {
        var updated = repository.update(InputValues.requiredText(contractNo, "contractNo"), normalize(request))
                .orElseThrow(WorkOverlapContractService::contractNotFound);
        if (updated.changed()) {
            notifyChange(updated.contract(), "수정", WorkOverlapContractNoticeTarget.detail(updated.contract().contractNo()));
        }
        return withRemainingDays(updated.contract());
    }

    @Override
    @Transactional
    public void delete(String contractNo) {
        var deleted = repository.delete(InputValues.requiredText(contractNo, "contractNo"))
                .orElseThrow(WorkOverlapContractService::contractNotFound);
        notifyChange(deleted, "삭제", WorkOverlapContractNoticeTarget.MENU_PATH);
    }

    private void notifyChange(WorkOverlapContract contract, String action, String targetPath) {
        notifications.publish(targetPath, "업무중복도 계약 " + action, contract.serviceName());
    }

    private WorkOverlapContract withRemainingDays(WorkOverlapContract contract) {
        return contract.withRemainDate(remainingDays.forDates(contract.contractNo(),
                contract.constructionCompleteDate(), contract.managementServiceCompleteDate()));
    }

    private WorkOverlapContract findContract(String contractNo) {
        return repository.findById(InputValues.requiredText(contractNo, "contractNo"))
                .orElseThrow(WorkOverlapContractService::contractNotFound);
    }

    private static ApplicationException contractNotFound() {
        return notFound("업무중복도 계약 정보를 찾을 수 없습니다.");
    }

    private WorkOverlapContractCommand normalize(WorkOverlapContractCommand request) {
        if (request == null) {
            throw badRequest("Request body is required.");
        }
        return new WorkOverlapContractCommand(
                limitedText(request.serviceType(), SHORT_TEXT_MAX_LENGTH, "serviceType"),
                limitedText(request.clientName(), CLIENT_NAME_MAX_LENGTH, "clientName"),
                limitedText(request.supervisingDepartmentCode(), SHORT_TEXT_MAX_LENGTH, "supervisingDepartmentCode"),
                request.publicContractYn(),
                InputValues.requiredText(request.serviceName(), SERVICE_NAME_MAX_LENGTH, "serviceName"),
                date(request.constructionStartDate(), "constructionStartDate"),
                date(request.constructionCompleteDate(), "constructionCompleteDate"),
                date(request.managementServiceCompleteDate(), "managementServiceCompleteDate"),
                nonNegative(request.contractAmount(), "contractAmount"),
                nonNegative(request.shareAmount(), "shareAmount"),
                limitedText(request.jointContractRatio(), SHORT_TEXT_MAX_LENGTH, "jointContractRatio"),
                Boolean.TRUE.equals(request.performanceCertification()),
                Boolean.TRUE.equals(request.participateListDocument()),
                Boolean.TRUE.equals(request.cemsConfirm()),
                request.cemsRegistered(),
                limitedText(request.remark(), REMARK_MAX_LENGTH, "remark")
        );
    }

    private String generateContractNo() {
        long nextValue = repository.nextContractNoSequenceValue();
        String contractNo = String.format(Locale.ROOT, "C%07d", nextValue);
        InputValues.validateMaxLength(contractNo, CONTRACT_NO_MAX_LENGTH, "contractNo");
        return contractNo;
    }

    private WorkOverlapContractSearch normalizeSearch(
            String keyword, String serviceType, String clientName, String engineerName,
            String constructionStartDateFrom, String constructionStartDateTo,
            Boolean performanceCertification, Boolean participateListDocument, Boolean cemsRegistered,
            String status, String referenceDate
    ) {
        return new WorkOverlapContractSearch(
                keyword(keyword), trimToNull(serviceType), trimToNull(clientName), trimToNull(engineerName),
                date(constructionStartDateFrom, "constructionStartDateFrom"),
                date(constructionStartDateTo, "constructionStartDateTo"),
                performanceCertification, participateListDocument, cemsRegistered, trimToNull(status),
                referenceDate(referenceDate)
        );
    }

    private String limitedText(String value, int maxLength, String fieldName) {
        String normalized = trimToNull(value);
        InputValues.validateMaxLength(normalized, maxLength, fieldName);
        return normalized;
    }

    private String keyword(String value) {
        String normalized = trimToNull(value);
        return normalized == null ? null : "%" + normalized.toLowerCase(Locale.ROOT) + "%";
    }

    private String date(String value, String fieldName) {
        String normalized = trimToNull(value);
        if (normalized == null) {
            return null;
        }
        String compact = normalized.replace("-", "");
        if (!compact.matches("\\d{8}")) {
            throw badRequest(fieldName + " must be YYYYMMDD.");
        }
        return compact;
    }

    private String referenceDate(String value) {
        String normalized = trimToNull(value);
        if (normalized == null) {
            // 상태와 잔여일 계산은 호출 시점의 오늘을 기준으로 하여 화면의 기본 조회가 동작하도록 한다.
            return LocalDate.now(clock.withZone(ZoneId.systemDefault())).format(BASIC_DATE_FORMATTER);
        }
        return date(normalized, "referenceDate");
    }

    private boolean isBetweenDates(String targetKey, String fromKey, String toKey) {
        if (targetKey == null) {
            return false;
        }
        if (fromKey != null && targetKey.compareTo(fromKey) < 0) {
            return false;
        }
        if (toKey != null && targetKey.compareTo(toKey) > 0) {
            return false;
        }
        return fromKey != null || toKey != null;
    }

}
