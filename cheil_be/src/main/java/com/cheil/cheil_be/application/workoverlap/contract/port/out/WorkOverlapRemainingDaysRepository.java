package com.cheil.cheil_be.application.workoverlap.contract.port.out;

import java.util.List;
import java.util.Map;

public interface WorkOverlapRemainingDaysRepository {
    Map<String, Integer> findByContractNos(List<String> contractNos, String referenceDate);

    Integer calculate(String contractNo, String serviceEnd, String managementEnd, String referenceDate);
}
