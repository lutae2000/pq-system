package com.cheil.cheil_be.application.workoverlap.contract.port.out;

import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContract;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractCommand;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractSearch;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface WorkOverlapContractRepository {
    Page<WorkOverlapContract> findAll(WorkOverlapContractSearch search, Pageable pageable);

    List<WorkOverlapContract> findAll(WorkOverlapContractSearch search);

    Optional<WorkOverlapContract> findById(String contractNo);

    long nextContractNoSequenceValue();

    WorkOverlapContract create(String contractNo, WorkOverlapContractCommand command);

    Optional<UpdateResult> update(String contractNo, WorkOverlapContractCommand command);

    Optional<WorkOverlapContract> delete(String contractNo);

    record UpdateResult(WorkOverlapContract contract, boolean changed) {
    }
}
