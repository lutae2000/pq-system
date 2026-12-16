package com.cheil.cheil_be.adapter.in.web.engineerperformancedoc;

import java.sql.Timestamp;
import java.util.List;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.web.multipart.MultipartFile;

import com.cheil.cheil_be.application.engineerperformancedoc.service.EngineerPerformanceDocumentService;
import com.cheil.cheil_be.application.engineerperformancedoc.service.HwpxDocumentGenerationService;
import com.cheil.cheil_be.application.engineerperformancedoc.model.CertificateDownload;
import com.cheil.cheil_be.application.engineerperformancedoc.model.EngineerProjectHistoryOrder;
import com.cheil.cheil_be.application.engineerperformancedoc.port.in.FindEngineerProjectHistoriesUseCase;
import com.cheil.cheil_be.application.engineerperformancedoc.port.in.PerformanceCertificateUseCase;
import com.cheil.cheil_be.application.engineerperformancedoc.port.in.ReplaceEngineerReviewResultsUseCase;
import com.cheil.cheil_be.application.engineerperformancedoc.model.DocumentValueSetting;
import com.cheil.cheil_be.application.engineerperformancedoc.port.in.DocumentValueSettingUseCase;
import com.cheil.cheil_be.application.engineerperformancedoc.port.in.SaveDocumentValueSettingCommand;

/** 기술자 실적 증명서와 HWPX 문서 생성 및 검토 결과를 관리하는 API다. */
@RestController
@RequestMapping("/pq/engineer-performance-docs")
@RequiredArgsConstructor
public class EngineerPerformanceDocumentController {

    private final EngineerPerformanceDocumentService engineerPerformanceDocumentService;
    private final FindEngineerProjectHistoriesUseCase findEngineerProjectHistories;
    private final DocumentValueSettingUseCase documentValueSettingUseCase;
    private final HwpxDocumentGenerationService hwpxDocumentGenerationService;
    private final PerformanceCertificateUseCase performanceCertificateGenerationService;
    private final ReplaceEngineerReviewResultsUseCase replaceEngineerReviewResults;

    @PostMapping("/performance-certificates/generate")
    public ResponseEntity<byte[]> generatePerformanceCertificate(
            @RequestBody PerformanceCertificateGenerateRequest request
    ) {
        return certificateResponse(performanceCertificateGenerationService.generate(request.toCommand()));
    }

    @PostMapping("/performance-certificates/generate-batch")
    public ResponseEntity<byte[]> generatePerformanceCertificateBatch(
            @RequestBody PerformanceCertificateGenerateRequest request
    ) {
        return certificateResponse(performanceCertificateGenerationService.generateBatch(request.toCommand()));
    }

    private ResponseEntity<byte[]> certificateResponse(CertificateDownload download) {
        String filename = download.archive() ? "실적증명서.zip" : "실적증명서.hwpx";
        return ResponseEntity.ok()
                .contentType(download.archive() ? MediaType.valueOf("application/zip") : MediaType.APPLICATION_OCTET_STREAM)
                .contentLength(download.content().length)
                .header("X-Attachment-Error-Count", Integer.toString(download.failedAttachmentCount()))
                .header("X-Generated-Document-Count", Integer.toString(download.documentCount()))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(filename, java.nio.charset.StandardCharsets.UTF_8)
                        .build().toString())
                .body(download.content());
    }

    @PostMapping(value = "/hwpx/inspect", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<List<HwpxTemplateFieldResponse>> inspectHwpx(@RequestPart("template") MultipartFile template) {
        return ResponseEntity.ok(hwpxDocumentGenerationService.inspect(template));
    }

    @PostMapping(value = "/hwpx/generate", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<byte[]> generateHwpx(
            @RequestPart("template") MultipartFile template,
            @RequestPart("request") HwpxGenerateRequest request
    ) {
        byte[] content = hwpxDocumentGenerationService.generate(template, request);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .contentLength(content.length)
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename("기술인실적_산출물.zip", java.nio.charset.StandardCharsets.UTF_8)
                        .build().toString())
                .body(content);
    }

    @GetMapping("/project-histories")
    public ResponseEntity<List<EngineerProjectHistoryReviewResponse>> listProjectHistories(
            @RequestParam String engineerId,
            @RequestParam(required = false) String relatedProjectHistoryConditions,
            @RequestParam(defaultValue = "RECENT_COMPLETION") EngineerProjectHistoryOrder order
    ) {
        return projectHistories(engineerId, relatedProjectHistoryConditions, order);
    }

    @PostMapping("/project-histories/search")
    public ResponseEntity<List<EngineerProjectHistoryReviewResponse>> searchProjectHistories(
            @RequestBody EngineerProjectHistorySearchRequest request
    ) {
        return projectHistories(request.engineerId(), request.relatedProjectHistoryConditions(), request.order());
    }

    private ResponseEntity<List<EngineerProjectHistoryReviewResponse>> projectHistories(
            String engineerId, String relatedProjectHistoryConditions, EngineerProjectHistoryOrder order
    ) {
        return ResponseEntity.ok(
                findEngineerProjectHistories.findProjectHistories(engineerId, relatedProjectHistoryConditions, order)
                        .stream().map(EngineerProjectHistoryReviewResponse::from).toList()
        );
    }

    @GetMapping("/document-value-settings")
    public ResponseEntity<List<EngineerDocumentValueSettingResponse>> listDocumentValueSettings(@RequestParam Long bidSeq) {
        return ResponseEntity.ok(documentValueSettingUseCase.findByBidSeq(bidSeq).stream()
                .map(this::toResponse)
                .toList());
    }

    @GetMapping("/document-value-settings/worked-bid-seqs")
    public ResponseEntity<List<Long>> listWorkedBidSeqs() {
        return ResponseEntity.ok(documentValueSettingUseCase.findBidSeqsWorkedByCurrentActor());
    }

    @PutMapping("/document-value-settings")
    public ResponseEntity<EngineerDocumentValueSettingResponse> saveDocumentValueSetting(
            @RequestBody EngineerDocumentValueSettingRequest request
    ) {
        DocumentValueSetting setting = documentValueSettingUseCase.save(new SaveDocumentValueSettingCommand(
                request.bidSeq(), request.engineerId(), request.educationId(), request.licenseId()));
        return ResponseEntity.ok(toResponse(setting));
    }

    private EngineerDocumentValueSettingResponse toResponse(DocumentValueSetting setting) {
        return new EngineerDocumentValueSettingResponse(
                setting.bidSeq(), setting.engineerId(), setting.educationId(), setting.licenseId(),
                toTimestamp(setting.createdAt()), setting.createdId(),
                toTimestamp(setting.lastChangedAt()), setting.lastChangedId());
    }

    private Timestamp toTimestamp(java.time.Instant value) {
        return value == null ? null : Timestamp.from(value);
    }

    /**
     * 인사이력 검토 결과 목록을 조회한다.
     */
    @GetMapping("/review-results")
    public ResponseEntity<List<EngineerProjectHistoryReviewResponse>> listReviewResults(
            @RequestParam Long bidSeq,
            @RequestParam String engineerId,
            @RequestParam(required = false) String relatedProjectHistoryConditions
    ) {
        return ResponseEntity.ok(
                engineerPerformanceDocumentService.findReviewResults(bidSeq, engineerId, relatedProjectHistoryConditions)
        );
    }

    /**
     * 인사이력 검토 결과를 추가한다.
     */
    @PostMapping("/review-results")
    public ResponseEntity<EngineerProjectHistoryReviewResponse> createReviewResult(
            @RequestBody EngineerProjectHistoryReviewRequest request
    ) {
        return ResponseEntity.ok(engineerPerformanceDocumentService.createReviewResult(request));
    }

    /**
     * 검토 결과를 일괄 동기화한다.
     */
    @PostMapping("/review-results/sync")
    public ResponseEntity<List<EngineerProjectHistoryReviewResponse>> syncReviewResults(
            @RequestBody EngineerProjectHistoryReviewSyncRequest request
    ) {
        return ResponseEntity.ok(engineerPerformanceDocumentService.syncReviewResults(request));
    }

    @PutMapping("/review-results/conditions")
    public ResponseEntity<Void> replaceReviewResults(@RequestBody EngineerReviewResultsReplaceRequest request) {
        replaceEngineerReviewResults.replaceReviewResults(
                request.bidSeq(), request.engineerIds(), request.relatedProjectHistoryConditions());
        return ResponseEntity.noContent().build();
    }

    /**
     * 검토 결과를 수정한다.
     */
    @PutMapping("/review-results/{reviewId}")
    public ResponseEntity<EngineerProjectHistoryReviewResponse> updateReviewResult(
            @PathVariable Long reviewId,
            @RequestBody EngineerProjectHistoryReviewRequest request
    ) {
        return ResponseEntity.ok(engineerPerformanceDocumentService.updateReviewResult(reviewId, request));
    }

    /**
     * 검토 결과를 삭제한다.
     */
    @DeleteMapping("/review-results/{bidSeq}/{engineerId}/{reviewId}")
    public ResponseEntity<Void> deleteReviewResult(
            @PathVariable Long bidSeq,
            @PathVariable String engineerId,
            @PathVariable Long reviewId
    ) {
        engineerPerformanceDocumentService.deleteReviewResult(bidSeq, engineerId, reviewId);
        return ResponseEntity.noContent().build();
    }
}
