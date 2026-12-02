package com.cheil.cheil_be.application.workoverlap.contract;

import static com.cheil.cheil_be.application.common.validation.InputValues.basicDate;
import static com.cheil.cheil_be.application.common.validation.InputValues.requiredText;
import static com.cheil.cheil_be.application.common.exception.ApplicationException.badRequest;
import static com.cheil.cheil_be.application.common.exception.ApplicationException.notFound;

import java.util.List;
import com.cheil.cheil_be.application.common.port.out.CurrentActorPort;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapSuspension;
import com.cheil.cheil_be.application.workoverlap.contract.port.in.WorkOverlapSuspensionUseCase;
import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapSuspensionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class WorkOverlapSuspensionService implements WorkOverlapSuspensionUseCase {
    private final WorkOverlapSuspensionRepository repository;
    private final CurrentActorPort currentActor;

    @Override
    @Transactional(readOnly = true)
    public List<WorkOverlapSuspension> list(String contractNo) {
        return repository.list(requireContract(contractNo));
    }

    @Override
    @Transactional
    public void save(String contractNo, WorkOverlapSuspension input) {
        String contract = requireContract(contractNo);
        String start = basicDate(input.stopStartDate(), "중지 시작일", true);
        String end = basicDate(input.stopEndDate(), "중지 종료일", false);
        String restart = basicDate(input.restartDate(), "재개일", false);
        if (end != null && end.compareTo(start) < 0) {
            throw badRequest("중지 종료일은 중지 시작일 이후여야 합니다.");
        }
        if (restart != null && restart.compareTo(end != null ? end : start) < 0) {
            throw badRequest("재개일은 앞서 입력한 중지 날짜와 같거나 이후여야 합니다.");
        }
        if (!repository.save(contract, new WorkOverlapSuspension(input.id(), null, start, end, restart), currentActor.currentActor())) {
            throw notFound("기간정보 변경이력을 찾을 수 없습니다.");
        }
    }

    @Override
    @Transactional
    public void delete(String contractNo, long id) {
        if (!repository.delete(requireContract(contractNo), id)) {
            throw notFound("기간정보 변경이력을 찾을 수 없습니다.");
        }
    }

    private String requireContract(String contractNo) {
        String normalized = requiredText(contractNo, "contractNo");
        if (!repository.contractExists(normalized)) {
            throw notFound("업무중복도 계약 정보를 찾을 수 없습니다.");
        }
        return normalized;
    }
}
