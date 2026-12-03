package com.cheil.cheil_be.application.serviceperformance.port.out;

import com.cheil.cheil_be.application.serviceperformance.model.ServicePerformanceSearch;
import com.cheil.cheil_be.application.serviceperformance.model.ServicePerformanceCommand;
import com.cheil.cheil_be.application.serviceperformance.model.ServicePerformanceImportRow;
import com.cheil.cheil_be.application.serviceperformance.model.ServicePerformanceUpload;
import com.cheil.cheil_be.domain.serviceperformance.ServicePerformanceWorkType;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import com.cheil.cheil_be.application.serviceperformance.model.ServicePerformanceView;
public interface ServicePerformanceRepository {
    Page<com.cheil.cheil_be.application.serviceperformance.model.ServicePerformanceImportView> findImported(
            com.cheil.cheil_be.application.serviceperformance.model.ServicePerformanceImportSearch search,
            Pageable pageable);

    void replaceImported(ServicePerformanceWorkType workType, List<ServicePerformanceImportRow> rows, String actor);

    List<ServicePerformanceUpload> findLatestUploads();

    Page<ServicePerformanceView> findAll(ServicePerformanceSearch search, Pageable pageable);

    ServicePerformanceView findById(Long id);

    Long create(ServicePerformanceCommand command, String actor);

    int update(Long id, ServicePerformanceCommand command, String actor);

    int delete(Long id);
}
