package com.cheil.cheil_be.adapter.in.web.companyperformance;

import java.util.List;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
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

import com.cheil.cheil_be.application.companyperformance.port.in.CompanyPerformanceAdminUseCase;
import com.cheil.cheil_be.application.companyperformance.port.in.CompanyPerformanceSearchCondition;
import com.cheil.cheil_be.application.companyperformance.service.CompanyPerformanceContractPeriodQueryService;
import com.cheil.cheil_be.application.companyperformance.port.in.CompanyPerformanceConstructionKindUseCase;
import com.cheil.cheil_be.application.companyperformance.port.in.CompanyPerformanceEngineerUseCase;
import com.cheil.cheil_be.application.companyperformance.service.CompanyPerformanceMatchService;
import com.cheil.cheil_be.application.companyperformance.service.CompanyPerformanceOutlineQueryService;
import com.cheil.cheil_be.common.paging.PageRequests;
import com.cheil.cheil_be.common.web.PageResponse;
import com.cheil.cheil_be.domain.companyperformance.CompanyPerformance;

/** 회사 수행실적과 연결된 기간, 기술자, 공종, 수행개요를 관리하는 API다. */
@RestController
@RequestMapping("/pq/company-performances")
@RequiredArgsConstructor
public class CompanyPerformanceController {

    private final CompanyPerformanceAdminUseCase companyPerformanceAdminUseCase;
    private final CompanyPerformanceContractPeriodQueryService companyPerformanceContractPeriodQueryService;
    private final CompanyPerformanceConstructionKindUseCase companyPerformanceConstructionKindUseCase;
    private final CompanyPerformanceEngineerUseCase companyPerformanceEngineerUseCase;
    private final CompanyPerformanceMatchService companyPerformanceMatchService;
    private final CompanyPerformanceOutlineQueryService companyPerformanceOutlineQueryService;

    /**
     * 회사 실적 목록을 조회한다.
     */
    @GetMapping
    public ResponseEntity<PageResponse<CompanyPerformanceResponse>> list(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String jobName,
            @RequestParam(required = false) String orderClient,
            @RequestParam(required = false) String summary,
            @RequestParam(required = false) String remark,
            @RequestParam(required = false) String businessType,
            @RequestParam(required = false) String clientKind,
            @RequestParam(required = false) Boolean jobOwnYn,
            @RequestParam(required = false) String jobFinishYn,
            @RequestParam(required = false) String contractFromDate,
            @RequestParam(required = false) String contractToDate,
            @RequestParam(required = false) Long excludeDocumentTargetBidSeq,
            @PageableDefault(size = 20) Pageable pageable
    ) {
        Page<CompanyPerformance> result = companyPerformanceAdminUseCase.findAll(
                new CompanyPerformanceSearchCondition(
                        keyword,
                        jobName,
                        orderClient,
                        summary,
                        remark,
                        businessType,
                        clientKind,
                        jobOwnYn,
                        jobFinishYn,
                        contractFromDate,
                        contractToDate,
                        excludeDocumentTargetBidSeq
                ),
                PageRequests.of(pageable)
        );
        return ResponseEntity.ok(PageResponse.from(result, CompanyPerformanceResponse::from));
    }

    /**
     * 조건 적용용 전체 회사실적을 조회한다. 화면 페이지를 반복 호출하지 않도록
     * 페이지 제한 없이 한 번에 조회하며, 결과는 프론트에서 조건 비교 후 대상 저장에 사용한다.
     */
    @GetMapping("/all")
    public ResponseEntity<List<CompanyPerformanceResponse>> listAll(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String jobName,
            @RequestParam(required = false) String orderClient,
            @RequestParam(required = false) String summary,
            @RequestParam(required = false) String remark,
            @RequestParam(required = false) String businessType,
            @RequestParam(required = false) String clientKind,
            @RequestParam(required = false) Boolean jobOwnYn,
            @RequestParam(required = false) String jobFinishYn,
            @RequestParam(required = false) String contractFromDate,
            @RequestParam(required = false) String contractToDate,
            @RequestParam(required = false) Long excludeDocumentTargetBidSeq
    ) {
        Page<CompanyPerformance> result = companyPerformanceAdminUseCase.findAll(
                new CompanyPerformanceSearchCondition(
                        keyword,
                        jobName,
                        orderClient,
                        summary,
                        remark,
                        businessType,
                        clientKind,
                        jobOwnYn,
                        jobFinishYn,
                        contractFromDate,
                        contractToDate,
                        excludeDocumentTargetBidSeq
                ),
                org.springframework.data.domain.Pageable.unpaged()
        );
        return ResponseEntity.ok(result.getContent().stream().map(CompanyPerformanceResponse::from).toList());
    }

    /**
     * 실적에 연결할 기술자 후보를 조회한다.
     */
    @GetMapping("/engineer-candidates")
    public ResponseEntity<List<CompanyPerformanceEngineerCandidateResponse>> listEngineerCandidates(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false, defaultValue = "30") Integer limit
    ) {
        return ResponseEntity.ok(companyPerformanceEngineerUseCase.findEngineerCandidates(keyword, limit).stream()
                .map(CompanyPerformanceEngineerCandidateResponse::from)
                .toList());
    }

    /**
     * 회사 실적 단건을 조회한다.
     */
    @GetMapping("/{seq}")
    public ResponseEntity<CompanyPerformanceResponse> get(@PathVariable Long seq) {
        return ResponseEntity.ok(CompanyPerformanceResponse.from(companyPerformanceAdminUseCase.findById(seq)));
    }

    @PostMapping("/match-candidates")
    public ResponseEntity<List<CompanyPerformanceMatchResponse>> matchCandidates(
            @RequestBody CompanyPerformanceMatchRequest request
    ) {
        return ResponseEntity.ok(companyPerformanceMatchService.findMatches(request.jobNames(), request.threshold()));
    }

    /**
     * 계약기간 목록을 조회한다.
     */
    @GetMapping("/{seq}/contract-periods")
    public ResponseEntity<List<CompanyPerformanceContractPeriodResponse>> listContractPeriods(@PathVariable Long seq) {
        companyPerformanceAdminUseCase.findById(seq);
        return ResponseEntity.ok(companyPerformanceContractPeriodQueryService.findByPerformanceSeq(seq));
    }

    /**
     * 계약기간을 추가한다.
     */
    @PostMapping("/{seq}/contract-periods")
    public ResponseEntity<CompanyPerformanceContractPeriodResponse> createContractPeriod(
            @PathVariable Long seq,
            @RequestBody CompanyPerformanceContractPeriodRequest request
    ) {
        companyPerformanceAdminUseCase.findById(seq);
        return ResponseEntity.ok(companyPerformanceContractPeriodQueryService.create(seq, request));
    }

    /**
     * 계약기간을 수정한다.
     */
    @PutMapping("/{seq}/contract-periods/{contractPeriodId}")
    public ResponseEntity<CompanyPerformanceContractPeriodResponse> updateContractPeriod(
            @PathVariable Long seq,
            @PathVariable Long contractPeriodId,
            @RequestBody CompanyPerformanceContractPeriodRequest request
    ) {
        companyPerformanceAdminUseCase.findById(seq);
        return ResponseEntity.ok(companyPerformanceContractPeriodQueryService.update(seq, contractPeriodId, request));
    }

    /**
     * 계약기간을 삭제한다.
     */
    @DeleteMapping("/{seq}/contract-periods/{contractPeriodId}")
    public ResponseEntity<Void> deleteContractPeriod(@PathVariable Long seq, @PathVariable Long contractPeriodId) {
        companyPerformanceAdminUseCase.findById(seq);
        companyPerformanceContractPeriodQueryService.delete(seq, contractPeriodId);
        return ResponseEntity.noContent().build();
    }

    /**
     * 연결된 기술자 목록을 조회한다.
     */
    @GetMapping("/{seq}/engineers")
    public ResponseEntity<List<CompanyPerformanceEngineerResponse>> listEngineers(@PathVariable Long seq) {
        companyPerformanceAdminUseCase.findById(seq);
        return ResponseEntity.ok(companyPerformanceEngineerUseCase.findByPerformanceSeq(seq).stream()
                .map(CompanyPerformanceEngineerResponse::from)
                .toList());
    }

    /**
     * 회사실적에 연결된 공사종류 목록을 조회한다.
     *
     * <p>공사종류의 seq는 company_performances.seq를 참조하며,
     * 각 행은 공통코드 1/2/3레벨 코드 조합을 저장한다.</p>
     */
    /**
     * 공사종류 목록을 조회한다.
     */
    @GetMapping("/{seq}/construction-kinds")
    public ResponseEntity<List<CompanyPerformanceConstructionKindResponse>> listConstructionKinds(@PathVariable Long seq) {
        companyPerformanceAdminUseCase.findById(seq);
        return ResponseEntity.ok(companyPerformanceConstructionKindUseCase.findByPerformanceSeq(seq).stream()
                .map(CompanyPerformanceConstructionKindResponse::from)
                .toList());
    }

    /**
     * 회사실적에 공사종류 코드 조합을 추가한다.
     */
    /**
     * 공사종류를 추가한다.
     */
    @PostMapping("/{seq}/construction-kinds")
    public ResponseEntity<CompanyPerformanceConstructionKindResponse> createConstructionKind(
            @PathVariable Long seq,
            @RequestBody CompanyPerformanceConstructionKindRequest request
    ) {
        companyPerformanceAdminUseCase.findById(seq);
        return ResponseEntity.ok(CompanyPerformanceConstructionKindResponse.from(
                companyPerformanceConstructionKindUseCase.create(seq, request.toCommand())));
    }

    /**
     * 회사실적에 연결된 공사종류 코드 조합을 수정한다.
     */
    /**
     * 공사종류를 수정한다.
     */
    @PutMapping("/{seq}/construction-kinds/{constructionKindId}")
    public ResponseEntity<CompanyPerformanceConstructionKindResponse> updateConstructionKind(
            @PathVariable Long seq,
            @PathVariable Long constructionKindId,
            @RequestBody CompanyPerformanceConstructionKindRequest request
    ) {
        companyPerformanceAdminUseCase.findById(seq);
        return ResponseEntity.ok(CompanyPerformanceConstructionKindResponse.from(
                companyPerformanceConstructionKindUseCase.update(seq, constructionKindId, request.toCommand())));
    }

    /**
     * 회사실적에 연결된 공사종류 코드 조합을 삭제한다.
     */
    /**
     * 공사종류를 삭제한다.
     */
    @DeleteMapping("/{seq}/construction-kinds/{constructionKindId}")
    public ResponseEntity<Void> deleteConstructionKind(@PathVariable Long seq, @PathVariable Long constructionKindId) {
        companyPerformanceAdminUseCase.findById(seq);
        companyPerformanceConstructionKindUseCase.delete(seq, constructionKindId);
        return ResponseEntity.noContent().build();
    }

    /**
     * 기술자를 추가한다.
     */
    @PostMapping("/{seq}/engineers")
    public ResponseEntity<CompanyPerformanceEngineerResponse> createEngineer(
            @PathVariable Long seq,
            @Valid @RequestBody CompanyPerformanceEngineerRequest request
    ) {
        companyPerformanceAdminUseCase.findById(seq);
        return ResponseEntity.ok(CompanyPerformanceEngineerResponse.from(
                companyPerformanceEngineerUseCase.create(seq, request.toCommand())));
    }

    /**
     * 기술자 이력을 수정한다.
     */
    @PutMapping("/{seq}/engineers/{engineerHistoryId}")
    public ResponseEntity<CompanyPerformanceEngineerResponse> updateEngineer(
            @PathVariable Long seq,
            @PathVariable Long engineerHistoryId,
            @Valid @RequestBody CompanyPerformanceEngineerRequest request
    ) {
        companyPerformanceAdminUseCase.findById(seq);
        return ResponseEntity.ok(CompanyPerformanceEngineerResponse.from(
                companyPerformanceEngineerUseCase.update(seq, engineerHistoryId, request.toCommand())));
    }

    /**
     * 기술자 이력을 삭제한다.
     */
    @DeleteMapping("/{seq}/engineers/{engineerHistoryId}")
    public ResponseEntity<Void> deleteEngineer(@PathVariable Long seq, @PathVariable Long engineerHistoryId) {
        companyPerformanceAdminUseCase.findById(seq);
        companyPerformanceEngineerUseCase.delete(seq, engineerHistoryId);
        return ResponseEntity.noContent().build();
    }

    /**
     * 수행개요 목록을 조회한다.
     */
    @GetMapping("/{seq}/outlines")
    public ResponseEntity<List<CompanyPerformanceOutlineResponse>> listOutlines(@PathVariable Long seq) {
        companyPerformanceAdminUseCase.findById(seq);
        return ResponseEntity.ok(companyPerformanceOutlineQueryService.findByPerformanceSeq(seq));
    }

    /**
     * 수행개요를 추가한다.
     */
    @PostMapping("/{seq}/outlines")
    public ResponseEntity<CompanyPerformanceOutlineResponse> createOutline(
            @PathVariable Long seq,
            @RequestBody CompanyPerformanceOutlineRequest request
    ) {
        companyPerformanceAdminUseCase.findById(seq);
        return ResponseEntity.ok(companyPerformanceOutlineQueryService.create(seq, request));
    }

    /**
     * 수행개요를 수정한다.
     */
    @PutMapping("/{seq}/outlines/{outlineId}")
    public ResponseEntity<CompanyPerformanceOutlineResponse> updateOutline(
            @PathVariable Long seq,
            @PathVariable Long outlineId,
            @RequestBody CompanyPerformanceOutlineRequest request
    ) {
        companyPerformanceAdminUseCase.findById(seq);
        return ResponseEntity.ok(companyPerformanceOutlineQueryService.update(seq, outlineId, request));
    }

    /**
     * 수행개요를 삭제한다.
     */
    @DeleteMapping("/{seq}/outlines/{outlineId}")
    public ResponseEntity<Void> deleteOutline(@PathVariable Long seq, @PathVariable Long outlineId) {
        companyPerformanceAdminUseCase.findById(seq);
        companyPerformanceOutlineQueryService.delete(seq, outlineId);
        return ResponseEntity.noContent().build();
    }

    /**
     * 회사 실적을 일괄 신규 등록한다.
     */
    @PostMapping("/batch")
    public ResponseEntity<List<CompanyPerformanceResponse>> createAll(@RequestBody List<CompanyPerformanceUpsertRequest> requests) {
        return ResponseEntity.ok(companyPerformanceAdminUseCase.createAll(
                requests.stream().map(CompanyPerformanceUpsertRequest::toCommand).toList()
        ).stream().map(CompanyPerformanceResponse::from).toList());
    }

    /**
     * 회사 실적을 신규 등록한다.
     */
    @PostMapping
    public ResponseEntity<CompanyPerformanceResponse> create(@RequestBody CompanyPerformanceUpsertRequest request) {
        return ResponseEntity.ok(CompanyPerformanceResponse.from(companyPerformanceAdminUseCase.create(request.toCommand())));
    }

    /**
     * 회사 실적을 수정한다.
     */
    @PutMapping("/{seq}")
    public ResponseEntity<CompanyPerformanceResponse> update(
            @PathVariable Long seq,
            @RequestBody CompanyPerformanceUpsertRequest request
    ) {
        return ResponseEntity.ok(CompanyPerformanceResponse.from(companyPerformanceAdminUseCase.update(seq, request.toCommand())));
    }

    /**
     * 회사 실적을 삭제한다.
     */
    @DeleteMapping("/{seq}")
    public ResponseEntity<Void> delete(@PathVariable Long seq) {
        companyPerformanceAdminUseCase.delete(seq);
        return ResponseEntity.noContent().build();
    }
}
