package com.cheil.cheil_be.application.workoverlap.contract.port.in;

import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContract;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractCommand;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractSummary;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface WorkOverlapContractUseCase {
    Page<WorkOverlapContract> findAll(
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
    );

    WorkOverlapContractSummary summary(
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
    );

    WorkOverlapContract findByContractNo(String contractNo);

    void requireContract(String contractNo);

    WorkOverlapContract create(WorkOverlapContractCommand request);

    WorkOverlapContract update(String contractNo, WorkOverlapContractCommand request);

    void delete(String contractNo);
}
