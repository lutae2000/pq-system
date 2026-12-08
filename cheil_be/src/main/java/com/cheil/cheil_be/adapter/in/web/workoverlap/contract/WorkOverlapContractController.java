package com.cheil.cheil_be.adapter.in.web.workoverlap.contract;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

import com.cheil.cheil_be.application.workoverlap.contract.port.in.WorkOverlapContractEngineerUseCase;
import com.cheil.cheil_be.application.workoverlap.contract.port.in.WorkOverlapEngineerContractQueryUseCase;
import com.cheil.cheil_be.application.workoverlap.contract.port.in.WorkOverlapRemainingDaysUseCase;
import jakarta.validation.Valid;
import com.cheil.cheil_be.application.workoverlap.contract.port.in.WorkOverlapContractUseCase;
import com.cheil.cheil_be.common.paging.PageRequests;
import com.cheil.cheil_be.common.web.PageResponse;

/** 업무중복도 계약과 참여 기술자 및 변경 이력을 관리하는 API다. */
@RestController
@RequestMapping("/work-overlap-contracts")
@RequiredArgsConstructor
public class WorkOverlapContractController {

    private final WorkOverlapContractUseCase workOverlapContractService;
    private final WorkOverlapContractEngineerUseCase workOverlapContractEngineerService;
    private final WorkOverlapEngineerContractQueryUseCase engineerContractQuery;
    private final WorkOverlapRemainingDaysUseCase remainingDays;

    @GetMapping
    public ResponseEntity<PageResponse<WorkOverlapContractResponse>> list(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String serviceType,
            @RequestParam(required = false) String clientName,
            @RequestParam(required = false) String engineerName,
            @RequestParam(required = false) String constructionStartDateFrom,
            @RequestParam(required = false) String constructionStartDateTo,
            @RequestParam(required = false) Boolean performanceCertification,
            @RequestParam(required = false) Boolean participateListDocument,
            @RequestParam(required = false) Boolean cemsConfirm,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String referenceDate,
            @PageableDefault(size = 20) Pageable pageable
    ) {
        var result = workOverlapContractService.findAll(
                keyword,
                serviceType,
                clientName,
                engineerName,
                constructionStartDateFrom,
                constructionStartDateTo,
                performanceCertification,
                participateListDocument,
                cemsConfirm,
                status,
                referenceDate,
                PageRequests.of(pageable)
        );
        return ResponseEntity.ok(PageResponse.from(result, WorkOverlapContractResponse::from));
    }

    @GetMapping("/summary")
    public ResponseEntity<WorkOverlapContractSummaryResponse> summary(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String serviceType,
            @RequestParam(required = false) String clientName,
            @RequestParam(required = false) String engineerName,
            @RequestParam(required = false) String constructionStartDateFrom,
            @RequestParam(required = false) String constructionStartDateTo,
            @RequestParam(required = false) Boolean performanceCertification,
            @RequestParam(required = false) Boolean participateListDocument,
            @RequestParam(required = false) Boolean cemsConfirm,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String referenceDate
    ) {
        return ResponseEntity.ok(WorkOverlapContractSummaryResponse.from(workOverlapContractService.summary(
                keyword,
                serviceType,
                clientName,
                engineerName,
                constructionStartDateFrom,
                constructionStartDateTo,
                performanceCertification,
                participateListDocument,
                cemsConfirm,
                status,
                referenceDate
        )));
    }

    @GetMapping("/{contractNo}")
    public ResponseEntity<WorkOverlapContractResponse> get(@PathVariable String contractNo) {
        return ResponseEntity.ok(WorkOverlapContractResponse.from(workOverlapContractService.findByContractNo(contractNo)));
    }

    @GetMapping("/remaining-days")
    public RemainingDaysResponse remainingDays(
            @RequestParam(required = false) String contractNo,
            @RequestParam(required = false) String constructionCompleteDate,
            @RequestParam(required = false) String managementServiceCompleteDate
    ) {
        return new RemainingDaysResponse(remainingDays.preview(contractNo, constructionCompleteDate, managementServiceCompleteDate));
    }

    public record RemainingDaysResponse(Integer remainDate) {
    }

    @GetMapping("/engineers/{engineerId}")
    public ResponseEntity<PageResponse<WorkOverlapEngineerContractResponse>> listEngineerContracts(
            @PathVariable String engineerId,
            @RequestParam(required = false) String referenceDate,
            @RequestParam(required = false) String remainingDays,
            @RequestParam(required = false, defaultValue = "false") boolean excludeCompleted,
            @PageableDefault(size = 20) Pageable pageable
    ) {
        // This endpoint is covered by the same read permission as the contract page.
        var result = engineerContractQuery.findEngineerContracts(
                engineerId,
                referenceDate,
                remainingDays,
                excludeCompleted,
                PageRequests.of(pageable)
        );
        return ResponseEntity.ok(PageResponse.from(result, WorkOverlapEngineerContractResponse::from));
    }

    @GetMapping("/engineer-candidates")
    public ResponseEntity<List<WorkOverlapContractEngineerCandidateResponse>> listEngineerCandidates(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Integer limit
    ) {
        return ResponseEntity.ok(workOverlapContractEngineerService.findEngineerCandidates(keyword, limit).stream()
                .map(WorkOverlapContractEngineerCandidateResponse::from)
                .toList());
    }

    @GetMapping("/{contractNo}/engineers")
    public ResponseEntity<List<WorkOverlapContractEngineerResponse>> listEngineers(@PathVariable String contractNo) {
        workOverlapContractService.requireContract(contractNo);
        return ResponseEntity.ok(workOverlapContractEngineerService.findByContractNo(contractNo).stream()
                .map(WorkOverlapContractEngineerResponse::from)
                .toList());
    }

    @GetMapping("/{contractNo}/engineer-histories")
    public ResponseEntity<List<WorkOverlapContractEngineerHistoryResponse>> listEngineerHistories(@PathVariable String contractNo) {
        workOverlapContractService.requireContract(contractNo);
        return ResponseEntity.ok(workOverlapContractEngineerService.findHistoriesByContractNo(contractNo).stream()
                .map(WorkOverlapContractEngineerHistoryResponse::from)
                .toList());
    }

    @DeleteMapping("/{contractNo}/engineer-histories/{historyId}")
    public ResponseEntity<Void> deleteEngineerHistory(
            @PathVariable String contractNo,
            @PathVariable long historyId
    ) {
        workOverlapContractService.requireContract(contractNo);
        workOverlapContractEngineerService.deleteHistory(contractNo, historyId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{contractNo}/engineers")
    public ResponseEntity<WorkOverlapContractEngineerResponse> createEngineer(
            @PathVariable String contractNo,
            @Valid @RequestBody WorkOverlapContractEngineerRequest request
    ) {
        return ResponseEntity.ok(WorkOverlapContractEngineerResponse.from(
                workOverlapContractEngineerService.create(contractNo, request.toCommand())
        ));
    }

    @PutMapping("/{contractNo}/engineers/{engineerId}/sequences/{sequenceNo}")
    public ResponseEntity<WorkOverlapContractEngineerResponse> updateEngineer(
            @PathVariable String contractNo,
            @PathVariable String engineerId,
            @PathVariable int sequenceNo,
            @Valid @RequestBody WorkOverlapContractEngineerChangeRequest request
    ) {
        return ResponseEntity.ok(WorkOverlapContractEngineerResponse.from(
                workOverlapContractEngineerService.update(contractNo, engineerId, sequenceNo == 0 ? null : sequenceNo, request.toCommand())
        ));
    }

    @DeleteMapping("/{contractNo}/engineers/{engineerId}/sequences/{sequenceNo}")
    public ResponseEntity<Void> deleteEngineer(
            @PathVariable String contractNo,
            @PathVariable String engineerId,
            @PathVariable int sequenceNo
    ) {
        workOverlapContractEngineerService.delete(contractNo, engineerId, sequenceNo == 0 ? null : sequenceNo);
        return ResponseEntity.noContent().build();
    }

    @PostMapping
    public ResponseEntity<WorkOverlapContractResponse> create(@Valid @RequestBody WorkOverlapContractRequest request) {
        return ResponseEntity.ok(WorkOverlapContractResponse.from(workOverlapContractService.create(request.toCommand())));
    }

    @PutMapping("/{contractNo}")
    public ResponseEntity<WorkOverlapContractResponse> update(
            @PathVariable String contractNo,
            @Valid @RequestBody WorkOverlapContractRequest request
    ) {
        return ResponseEntity.ok(WorkOverlapContractResponse.from(workOverlapContractService.update(contractNo, request.toCommand())));
    }

    @DeleteMapping("/{contractNo}")
    public ResponseEntity<Void> delete(@PathVariable String contractNo) {
        workOverlapContractService.delete(contractNo);
        return ResponseEntity.noContent().build();
    }
}
