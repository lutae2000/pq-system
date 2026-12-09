package com.cheil.cheil_be.application.workoverlap.contract.port.out;

import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineer;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineerCandidate;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineerHistory;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineerHistorySaveCommand;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineerSaveCommand;

import java.util.List;
import java.util.Optional;

public interface WorkOverlapContractEngineerRepository {

    List<WorkOverlapContractEngineerCandidate> findCandidates(String keyword, int limit);

    List<WorkOverlapContractEngineer> findByContractNo(String contractNo);

    Optional<WorkOverlapContractEngineer> findById(String contractNo, long id);

    List<WorkOverlapContractEngineerHistory> findHistoriesByContractNo(String contractNo);

    long create(WorkOverlapContractEngineerSaveCommand command);

    boolean update(long id, String currentEngineerId, WorkOverlapContractEngineerSaveCommand command);

    boolean delete(String contractNo, long id);

    boolean deleteHistory(String contractNo, long historyId);

    void createHistory(WorkOverlapContractEngineerHistorySaveCommand command);
}
