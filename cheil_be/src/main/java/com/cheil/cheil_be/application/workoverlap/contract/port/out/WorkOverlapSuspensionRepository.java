package com.cheil.cheil_be.application.workoverlap.contract.port.out;

import java.util.List;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapSuspension;

public interface WorkOverlapSuspensionRepository {
    boolean contractExists(String contractNo);
    List<WorkOverlapSuspension> list(String contractNo);
    boolean save(String contractNo, WorkOverlapSuspension suspension, String actor);
    boolean delete(String contractNo, long id);
}
