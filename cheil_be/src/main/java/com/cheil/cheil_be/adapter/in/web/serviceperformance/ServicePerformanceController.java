package com.cheil.cheil_be.adapter.in.web.serviceperformance;

import com.cheil.cheil_be.application.serviceperformance.model.ServicePerformanceImportSearch;
import com.cheil.cheil_be.application.serviceperformance.model.ServicePerformanceQuery;
import com.cheil.cheil_be.application.serviceperformance.port.in.ServicePerformanceUseCase;
import com.cheil.cheil_be.common.paging.PageRequests;
import com.cheil.cheil_be.common.web.PageResponse;
import com.cheil.cheil_be.domain.serviceperformance.ServicePerformanceWorkType;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.List;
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

/** 용역 수행성과를 조회하고 관리하는 API다. */
@RestController
@RequestMapping("/pq/service-performance-management")
@RequiredArgsConstructor
public class ServicePerformanceController {

    private final ServicePerformanceUseCase servicePerformanceUseCase;

    @GetMapping("/imported")
    public ResponseEntity<PageResponse<ServicePerformanceImportResponse>> imported(
            @RequestParam(required = false) ServicePerformanceWorkType workType,
            @RequestParam(required = false) String client,
            @RequestParam(required = false) String serviceName,
            @RequestParam(required = false) String serviceCategory,
            @RequestParam(required = false) String detailField,
            @RequestParam(required = false) String evaluationEndDateFrom,
            @RequestParam(required = false) String evaluationEndDateTo,
            @PageableDefault(size = 100) Pageable pageable) {
        var search = new ServicePerformanceImportSearch(workType, client, serviceName, serviceCategory, detailField, evaluationEndDateFrom, evaluationEndDateTo);
        return ResponseEntity.ok(PageResponse.from(servicePerformanceUseCase.findImported(search, PageRequests.of(pageable)), ServicePerformanceImportResponse::from));
    }

    @PostMapping("/import")
    public ResponseEntity<Integer> replaceImported(
            @RequestParam ServicePerformanceWorkType workType,
            @Valid @RequestBody java.util.List<@Valid ServicePerformanceImportRequest> rows) {
        return ResponseEntity.ok(servicePerformanceUseCase.replaceImported(
                workType, rows.stream().map(ServicePerformanceImportRequest::toRow).toList()));
    }

    @GetMapping("/imports/latest")
    public List<LatestUploadResponse> latestUploads() {
        return servicePerformanceUseCase.findLatestUploads().stream()
                .map(upload -> new LatestUploadResponse(upload.workType(), upload.uploadedAt(), upload.uploadedBy(), upload.uploadedByName()))
                .toList();
    }

    public record LatestUploadResponse(ServicePerformanceWorkType workType, Instant uploadedAt, String uploadedBy, String uploadedByName) {
    }

    @GetMapping
    public ResponseEntity<PageResponse<ServicePerformanceResponse>> list(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String clientCode,
            @RequestParam(required = false) String fieldName,
            @RequestParam(required = false) String siteName,
            @RequestParam(required = false) String referenceDate,
            @RequestParam(required = false) String periodType,
            @PageableDefault(size = 20) Pageable pageable
    ) {
        var safePageable = PageRequests.of(pageable);
        var result = servicePerformanceUseCase.findAll(new ServicePerformanceQuery(
                keyword,
                clientCode,
                fieldName,
                siteName,
                referenceDate,
                periodType
        ), safePageable);
        return ResponseEntity.ok(PageResponse.from(result, ServicePerformanceResponse::from));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ServicePerformanceResponse> get(@PathVariable Long id) {
        return ResponseEntity.ok(ServicePerformanceResponse.from(servicePerformanceUseCase.findById(id)));
    }

    @PostMapping
    public ResponseEntity<ServicePerformanceResponse> create(@Valid @RequestBody ServicePerformanceRequest request) {
        return ResponseEntity.ok(ServicePerformanceResponse.from(
                servicePerformanceUseCase.create(request.toCommand())
        ));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ServicePerformanceResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody ServicePerformanceRequest request
    ) {
        return ResponseEntity.ok(ServicePerformanceResponse.from(
                servicePerformanceUseCase.update(id, request.toCommand())
        ));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        servicePerformanceUseCase.delete(id);
        return ResponseEntity.noContent().build();
    }

}
