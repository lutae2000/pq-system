package com.cheil.cheil_be.application.workoverlap.contract;

import com.cheil.cheil_be.application.common.validation.InputValues;

import static com.cheil.cheil_be.application.common.exception.ApplicationException.badRequest;
import static com.cheil.cheil_be.application.common.exception.ApplicationException.notFound;
import static com.cheil.cheil_be.application.common.validation.InputValues.nonNegative;
import static com.cheil.cheil_be.common.text.StringValues.trimToNull;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.List;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cheil.cheil_be.adapter.in.web.workoverlap.contract.WorkOverlapContractRequest;
import com.cheil.cheil_be.adapter.in.web.workoverlap.contract.WorkOverlapContractResponse;
import com.cheil.cheil_be.adapter.in.web.workoverlap.contract.WorkOverlapContractSummaryResponse;
import com.cheil.cheil_be.adapter.out.persistence.workoverlap.contract.WorkOverlapContractEntity;
import com.cheil.cheil_be.adapter.out.persistence.workoverlap.contract.WorkOverlapContractJpaRepository;
import com.cheil.cheil_be.common.text.StringValues;

/** 업무중복도 계약의 본문과 계약별 요약을 조회하고 관리하는 서비스. */
@Service
@RequiredArgsConstructor
public class WorkOverlapContractService {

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

    private final WorkOverlapContractJpaRepository repository;
    private final JdbcClient jdbcClient;
    private final WorkOverlapRemainingDaysService remainingDays;

    @Transactional(readOnly = true)
    public Page<WorkOverlapContractResponse> findAll(
            String keyword,
            String serviceType,
            String clientName,
            String engineerName,
            String constructionStartDateFrom,
            String constructionStartDateTo,
            Boolean performanceCertification,
            Boolean participateListDocument,
            Boolean cemsConfirm,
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
        String normalizedKeyword = keyword(keyword);
        String normalizedServiceType = trimToNull(serviceType);
        String normalizedClientName = trimToNull(clientName);
        String normalizedEngineerName = trimToNull(engineerName);
        String normalizedConstructionStartDateFrom = date(constructionStartDateFrom, "constructionStartDateFrom");
        String normalizedConstructionStartDateTo = date(constructionStartDateTo, "constructionStartDateTo");
        Boolean normalizedPerformanceCertification = performanceCertification;
        Boolean normalizedParticipateListDocument = participateListDocument;
        Boolean normalizedCemsConfirm = cemsConfirm;
        String normalizedStatus = trimToNull(status);
        String normalizedReferenceDate = referenceDate(referenceDate);
        List<String> engineerContractNos = normalizedEngineerName == null ? null : findContractNosByEngineerName(normalizedEngineerName);

        if (engineerContractNos != null && engineerContractNos.isEmpty()) {
            return Page.empty(contractPageable);
        }

        if (normalizedKeyword == null
                && normalizedServiceType == null
                && normalizedClientName == null
                && normalizedEngineerName == null
                && normalizedConstructionStartDateFrom == null
                && normalizedConstructionStartDateTo == null
                && normalizedPerformanceCertification == null
                && normalizedParticipateListDocument == null
                && normalizedCemsConfirm == null
                && normalizedStatus == null) {
            return withRemainingDays(repository.findAll(contractPageable));
        }

        return withRemainingDays(repository.findAll(
                        searchSpec(
                                normalizedKeyword,
                                normalizedServiceType,
                                normalizedClientName,
                                engineerContractNos,
                                normalizedConstructionStartDateFrom,
                                normalizedConstructionStartDateTo,
                                normalizedPerformanceCertification,
                                normalizedParticipateListDocument,
                                normalizedCemsConfirm,
                                normalizedStatus,
                                normalizedReferenceDate
                        ),
                        contractPageable
                ));
    }

    private Page<WorkOverlapContractResponse> withRemainingDays(Page<WorkOverlapContractEntity> contracts) {
        var days = remainingDays.forContracts(contracts.stream().map(WorkOverlapContractEntity::getContractNo).toList());
        return contracts.map(contract -> contract.toResponse(days.get(contract.getContractNo())));
    }

    @Transactional(readOnly = true)
    public WorkOverlapContractSummaryResponse summary(
            String keyword,
            String serviceType,
            String clientName,
            String engineerName,
            String constructionStartDateFrom,
            String constructionStartDateTo,
            Boolean performanceCertification,
            Boolean participateListDocument,
            Boolean cemsConfirm,
            String status,
            String referenceDate
    ) {
        String normalizedKeyword = keyword(keyword);
        String normalizedServiceType = trimToNull(serviceType);
        String normalizedClientName = trimToNull(clientName);
        String normalizedEngineerName = trimToNull(engineerName);
        String normalizedConstructionStartDateFrom = date(constructionStartDateFrom, "constructionStartDateFrom");
        String normalizedConstructionStartDateTo = date(constructionStartDateTo, "constructionStartDateTo");
        Boolean normalizedPerformanceCertification = performanceCertification;
        Boolean normalizedParticipateListDocument = participateListDocument;
        Boolean normalizedCemsConfirm = cemsConfirm;
        String normalizedStatus = trimToNull(status);
        String normalizedReferenceDate = referenceDate(referenceDate);
        List<String> engineerContractNos = normalizedEngineerName == null ? null : findContractNosByEngineerName(normalizedEngineerName);

        List<WorkOverlapContractEntity> entities = engineerContractNos != null && engineerContractNos.isEmpty()
                ? List.of()
                : normalizedKeyword == null
                && normalizedServiceType == null
                && normalizedClientName == null
                && normalizedEngineerName == null
                && normalizedConstructionStartDateFrom == null
                && normalizedConstructionStartDateTo == null
                && normalizedPerformanceCertification == null
                && normalizedParticipateListDocument == null
                && normalizedCemsConfirm == null
                && normalizedStatus == null
                ? repository.findAll()
                : repository.findAll(
                        searchSpec(
                                normalizedKeyword,
                                normalizedServiceType,
                                normalizedClientName,
                                engineerContractNos,
                                normalizedConstructionStartDateFrom,
                                normalizedConstructionStartDateTo,
                                normalizedPerformanceCertification,
                                normalizedParticipateListDocument,
                                normalizedCemsConfirm,
                                normalizedStatus,
                                normalizedReferenceDate
                        )
                );

        long progressCount = 0L;
        long completedCount = 0L;
        long stoppedCount = 0L;
        long processedCount = 0L;
        long unprocessedCount = 0L;
        BigDecimal contractAmount = BigDecimal.ZERO;

        for (WorkOverlapContractEntity entity : entities) {
            boolean stopped = isBetweenDates(normalizedReferenceDate, entity.getConstructionStopFromDate(), entity.getConstructionStopToDate());
            boolean completed = entity.getConstructionCompleteDate() != null && normalizedReferenceDate.compareTo(entity.getConstructionCompleteDate()) > 0;
            boolean processed = entity.isPerformanceCertification()
                    && entity.isParticipateListDocument()
                    && entity.isCemsConfirm();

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

            if (entity.getContractAmount() != null) {
                contractAmount = contractAmount.add(entity.getContractAmount());
            }
        }

        return new WorkOverlapContractSummaryResponse(
                progressCount,
                completedCount,
                stoppedCount,
                processedCount,
                unprocessedCount,
                entities.size(),
                contractAmount
        );
    }

    @Transactional(readOnly = true)
    public WorkOverlapContractResponse findByContractNo(String contractNo) {
        return toResponse(findEntity(contractNo));
    }

    @Transactional(readOnly = true)
    public void requireContract(String contractNo) {
        findEntity(contractNo);
    }

    @Transactional
    public WorkOverlapContractResponse create(WorkOverlapContractRequest request) {
        WorkOverlapContractEntity saved = repository.save(new WorkOverlapContractEntity(generateContractNo(), normalize(request)));
        return toResponse(saved);
    }

    @Transactional
    public WorkOverlapContractResponse update(String contractNo, WorkOverlapContractRequest request) {
        WorkOverlapContractEntity entity = findEntity(contractNo);
        entity.update(normalize(request));
        return toResponse(entity);
    }

    @Transactional
    public void delete(String contractNo) {
        repository.delete(findEntity(contractNo));
    }

    private WorkOverlapContractResponse toResponse(WorkOverlapContractEntity contract) {
        return contract.toResponse(remainingDays.forDates(contract.getContractNo(),
                contract.getConstructionCompleteDate(), contract.getManagementServiceCompleteDate()));
    }

    private WorkOverlapContractEntity findEntity(String contractNo) {
        String normalizedContractNo = trimToNull(contractNo);
        if (normalizedContractNo == null) {
            throw badRequest("contractNo is required.");
        }
        return repository.findById(normalizedContractNo)
                .orElseThrow(() -> notFound("업무중복도 계약 정보를 찾을 수 없습니다."));
    }

    private WorkOverlapContractRequest normalize(WorkOverlapContractRequest request) {
        if (request == null) {
            throw badRequest("Request body is required.");
        }
        return new WorkOverlapContractRequest(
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
                limitedText(request.remark(), REMARK_MAX_LENGTH, "remark")
        );
    }

    private String generateContractNo() {
        long nextValue = repository.nextContractNoSequenceValue();
        String contractNo = String.format(Locale.ROOT, "C%07d", nextValue);
        InputValues.validateMaxLength(contractNo, CONTRACT_NO_MAX_LENGTH, "contractNo");
        return contractNo;
    }

    private Specification<WorkOverlapContractEntity> searchSpec(
            String keyword,
            String serviceType,
            String clientName,
            List<String> engineerContractNos,
            String constructionStartDateFrom,
            String constructionStartDateTo,
            Boolean performanceCertification,
            Boolean participateListDocument,
            Boolean cemsConfirm,
            String status,
            String referenceDate
    ) {
        return (root, query, criteriaBuilder) -> {
            var predicate = criteriaBuilder.conjunction();

            if (keyword != null) {
                predicate = criteriaBuilder.and(
                        predicate,
                        criteriaBuilder.or(
                                criteriaBuilder.like(criteriaBuilder.lower(root.get("contractNo")), keyword),
                                criteriaBuilder.like(criteriaBuilder.lower(criteriaBuilder.coalesce(root.get("serviceType"), "")), keyword),
                                criteriaBuilder.like(criteriaBuilder.lower(criteriaBuilder.coalesce(root.get("clientName"), "")), keyword),
                                criteriaBuilder.like(criteriaBuilder.lower(root.get("serviceName")), keyword),
                                criteriaBuilder.like(criteriaBuilder.lower(criteriaBuilder.coalesce(root.get("remark"), "")), keyword)
                        )
                );
            }
            if (serviceType != null) {
                predicate = criteriaBuilder.and(predicate, criteriaBuilder.like(root.get("serviceType"), "%" + serviceType + "%"));
            }
            if (clientName != null) {
                predicate = criteriaBuilder.and(predicate, criteriaBuilder.like(root.get("clientName"), "%" + clientName + "%"));
            }
            if (engineerContractNos != null) {
                predicate = criteriaBuilder.and(predicate, root.get("contractNo").in(engineerContractNos));
            }
            if (constructionStartDateFrom != null) {
                predicate = criteriaBuilder.and(predicate, criteriaBuilder.greaterThanOrEqualTo(root.get("constructionStartDate"), constructionStartDateFrom));
            }
            if (constructionStartDateTo != null) {
                predicate = criteriaBuilder.and(predicate, criteriaBuilder.lessThanOrEqualTo(root.get("constructionStartDate"), constructionStartDateTo));
            }
            if (performanceCertification != null) {
                predicate = criteriaBuilder.and(predicate, criteriaBuilder.equal(root.get("performanceCertification"), performanceCertification));
            }
            if (participateListDocument != null) {
                predicate = criteriaBuilder.and(predicate, criteriaBuilder.equal(root.get("participateListDocument"), participateListDocument));
            }
            if (cemsConfirm != null) {
                predicate = criteriaBuilder.and(predicate, criteriaBuilder.equal(root.get("cemsConfirm"), cemsConfirm));
            }
            if (status != null) {
                predicate = criteriaBuilder.and(predicate, statusPredicate(criteriaBuilder, root, status, referenceDate));
            }

            return predicate;
        };
    }

    private List<String> findContractNosByEngineerName(String engineerName) {
        return jdbcClient.sql("""
                        SELECT DISTINCT e.contract_no
                        FROM work_overlap_contract_engineers e
                        LEFT JOIN pq_engineer_master m ON m.engr_id = e.engr_id
                        WHERE LOWER(e.engr_id) LIKE LOWER(CONCAT('%', :engineerName, '%'))
                           OR LOWER(COALESCE(m.namekor, '')) LIKE LOWER(CONCAT('%', :engineerName, '%'))
                        ORDER BY e.contract_no
                        """)
                .param("engineerName", engineerName)
                .query(String.class)
                .list();
    }

    private jakarta.persistence.criteria.Predicate statusPredicate(
            jakarta.persistence.criteria.CriteriaBuilder criteriaBuilder,
            jakarta.persistence.criteria.Root<WorkOverlapContractEntity> root,
            String status,
            String referenceDate
    ) {
        jakarta.persistence.criteria.Expression<String> stopFrom = root.get("constructionStopFromDate").as(String.class);
        jakarta.persistence.criteria.Expression<String> stopTo = root.get("constructionStopToDate").as(String.class);
        jakarta.persistence.criteria.Expression<String> completeDate = root.get("constructionCompleteDate").as(String.class);

        jakarta.persistence.criteria.Predicate stopped = criteriaBuilder.and(
                criteriaBuilder.or(criteriaBuilder.isNotNull(stopFrom), criteriaBuilder.isNotNull(stopTo)),
                criteriaBuilder.or(criteriaBuilder.isNull(stopFrom), criteriaBuilder.lessThanOrEqualTo(stopFrom, referenceDate)),
                criteriaBuilder.or(criteriaBuilder.isNull(stopTo), criteriaBuilder.greaterThanOrEqualTo(stopTo, referenceDate))
        );
        jakarta.persistence.criteria.Predicate completed = criteriaBuilder.and(
                criteriaBuilder.isNotNull(completeDate),
                criteriaBuilder.lessThan(completeDate, referenceDate)
        );
        jakarta.persistence.criteria.Predicate progress = criteriaBuilder.and(
                criteriaBuilder.not(stopped),
                criteriaBuilder.not(completed)
        );

        return switch (status) {
            case "stopped" -> stopped;
            case "completed" -> criteriaBuilder.and(criteriaBuilder.not(stopped), completed);
            case "progress" -> progress;
            default -> criteriaBuilder.conjunction();
        };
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
            return LocalDate.now().format(BASIC_DATE_FORMATTER);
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
