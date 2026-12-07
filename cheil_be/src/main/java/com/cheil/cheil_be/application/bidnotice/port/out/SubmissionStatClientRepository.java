package com.cheil.cheil_be.application.bidnotice.port.out;

import com.cheil.cheil_be.application.bidnotice.model.SubmissionStatClient;
import com.cheil.cheil_be.application.bidnotice.model.SubmissionStatClientSearch;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface SubmissionStatClientRepository {
    Page<SubmissionStatClient> findAll(SubmissionStatClientSearch search, Pageable pageable);

    List<SubmissionStatClient> findOptions();

    boolean insert(SubmissionStatClient client);

    boolean update(SubmissionStatClient client);

    boolean reserveEnabledCode(String code);
}
