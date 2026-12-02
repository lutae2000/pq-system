package com.cheil.cheil_be.application.workoverlap.contract.port.in;

import java.util.List;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapSuspension;

public interface WorkOverlapSuspensionUseCase {
    List<WorkOverlapSuspension> list(String contractNo);
    void save(String contractNo, WorkOverlapSuspension suspension);
    void delete(String contractNo, long id);
}
