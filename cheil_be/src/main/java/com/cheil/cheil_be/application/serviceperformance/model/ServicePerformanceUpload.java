package com.cheil.cheil_be.application.serviceperformance.model;

import com.cheil.cheil_be.domain.serviceperformance.ServicePerformanceWorkType;
import java.time.Instant;

public record ServicePerformanceUpload(ServicePerformanceWorkType workType, Instant uploadedAt, String uploadedBy, String uploadedByName) {
}
