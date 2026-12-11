package com.cheil.cheil_be.adapter.out.persistence.workoverlap.contract;

import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContract;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractCommand;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractSearch;
import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapContractRepository;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class WorkOverlapContractRepositoryAdapter implements WorkOverlapContractRepository {
    private final WorkOverlapContractJpaRepository repository;
    private final JdbcClient jdbcClient;

    @Override
    public Page<WorkOverlapContract> findAll(WorkOverlapContractSearch search, Pageable pageable) {
        var engineerContracts = engineerContracts(search);
        if (engineerContracts != null && engineerContracts.isEmpty()) {
            return Page.empty(pageable);
        }
        return repository.findAll(searchSpec(search, engineerContracts), pageable)
                .map(WorkOverlapContractEntity::toModel);
    }

    @Override
    public List<WorkOverlapContract> findAll(WorkOverlapContractSearch search) {
        var engineerContracts = engineerContracts(search);
        if (engineerContracts != null && engineerContracts.isEmpty()) {
            return List.of();
        }
        return repository.findAll(searchSpec(search, engineerContracts)).stream()
                .map(WorkOverlapContractEntity::toModel)
                .toList();
    }

    private List<String> engineerContracts(WorkOverlapContractSearch search) {
        return search.engineerName() == null ? null : findContractNosByEngineerName(search.engineerName());
    }

    @Override
    public Optional<WorkOverlapContract> findById(String contractNo) {
        return repository.findById(contractNo).map(WorkOverlapContractEntity::toModel);
    }

    @Override
    public long nextContractNoSequenceValue() {
        return repository.nextContractNoSequenceValue();
    }

    @Override
    public WorkOverlapContract create(String contractNo, WorkOverlapContractCommand command) {
        return repository.save(new WorkOverlapContractEntity(contractNo, command)).toModel();
    }

    @Override
    public Optional<UpdateResult> update(String contractNo, WorkOverlapContractCommand command) {
        return repository.findById(contractNo).map(entity -> {
            var before = entity.toModel();
            entity.update(command);
            var after = entity.toModel();
            return new UpdateResult(after, !before.equals(after));
        });
    }

    @Override
    public Optional<WorkOverlapContract> delete(String contractNo) {
        return repository.findById(contractNo).map(entity -> {
            repository.delete(entity);
            return entity.toModel();
        });
    }

    private Specification<WorkOverlapContractEntity> searchSpec(WorkOverlapContractSearch search, List<String> engineerContractNos) {
        return (root, query, criteriaBuilder) -> {
            var predicate = criteriaBuilder.conjunction();

            if (search.keyword() != null) {
                predicate = criteriaBuilder.and(
                        predicate,
                        criteriaBuilder.or(
                                criteriaBuilder.like(criteriaBuilder.lower(root.get("contractNo")), search.keyword()),
                                criteriaBuilder.like(criteriaBuilder.lower(criteriaBuilder.coalesce(root.get("serviceType"), "")), search.keyword()),
                                criteriaBuilder.like(criteriaBuilder.lower(criteriaBuilder.coalesce(root.get("clientName"), "")), search.keyword()),
                                criteriaBuilder.like(criteriaBuilder.lower(root.get("serviceName")), search.keyword()),
                                criteriaBuilder.like(criteriaBuilder.lower(criteriaBuilder.coalesce(root.get("remark"), "")), search.keyword())
                        )
                );
            }
            if (search.serviceType() != null) {
                predicate = criteriaBuilder.and(predicate, criteriaBuilder.like(root.get("serviceType"), "%" + search.serviceType() + "%"));
            }
            if (search.clientName() != null) {
                predicate = criteriaBuilder.and(predicate, criteriaBuilder.like(root.get("clientName"), "%" + search.clientName() + "%"));
            }
            if (engineerContractNos != null) {
                predicate = criteriaBuilder.and(predicate, root.get("contractNo").in(engineerContractNos));
            }
            if (search.constructionStartDateFrom() != null) {
                predicate = criteriaBuilder.and(predicate, criteriaBuilder.greaterThanOrEqualTo(root.get("constructionStartDate"), search.constructionStartDateFrom()));
            }
            if (search.constructionStartDateTo() != null) {
                predicate = criteriaBuilder.and(predicate, criteriaBuilder.lessThanOrEqualTo(root.get("constructionStartDate"), search.constructionStartDateTo()));
            }
            if (search.performanceCertification() != null) {
                predicate = criteriaBuilder.and(predicate, criteriaBuilder.equal(root.get("performanceCertification"), search.performanceCertification()));
            }
            if (search.participateListDocument() != null) {
                predicate = criteriaBuilder.and(predicate, criteriaBuilder.equal(root.get("participateListDocument"), search.participateListDocument()));
            }
            if (search.cemsRegistered() != null) {
                predicate = criteriaBuilder.and(predicate, criteriaBuilder.equal(root.get("cemsRegistered"), search.cemsRegistered()));
            }
            if (search.status() != null) {
                predicate = criteriaBuilder.and(predicate, statusPredicate(criteriaBuilder, root, search.status(), search.referenceDate()));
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
}
