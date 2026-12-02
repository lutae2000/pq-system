package com.cheil.cheil_be.application.workoverlap.contract;

import static com.cheil.cheil_be.application.common.validation.InputValues.basicDate;
import static com.cheil.cheil_be.application.common.validation.InputValues.optionalText;

import com.cheil.cheil_be.application.workoverlap.contract.port.in.WorkOverlapRemainingDaysUseCase;
import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapRemainingDaysRepository;
import com.cheil.cheil_be.application.workoverlap.model.WorkOverlapContractSelectionCriteria;
import java.time.Clock;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class WorkOverlapRemainingDaysService implements WorkOverlapRemainingDaysUseCase {
    private final WorkOverlapRemainingDaysRepository repository;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public Integer preview(String contractNo, String serviceEnd, String managementEnd) {
        return forDates(optionalText(contractNo, 8, "contractNo"),
                basicDate(serviceEnd, "constructionCompleteDate", false),
                basicDate(managementEnd, "managementServiceCompleteDate", false));
    }

    Integer forDates(String contractNo, String serviceEnd, String managementEnd) {
        return repository.calculate(contractNo, serviceEnd, managementEnd,
                WorkOverlapContractSelectionCriteria.today(clock));
    }

    Map<String, Integer> forContracts(List<String> contractNos) {
        return contractNos.isEmpty() ? Map.of()
                : repository.findByContractNos(contractNos, WorkOverlapContractSelectionCriteria.today(clock));
    }
}
