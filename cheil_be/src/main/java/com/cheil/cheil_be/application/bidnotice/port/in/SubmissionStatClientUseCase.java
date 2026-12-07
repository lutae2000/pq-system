package com.cheil.cheil_be.application.bidnotice.port.in;

import com.cheil.cheil_be.application.bidnotice.model.SubmissionStatClient;
import com.cheil.cheil_be.application.bidnotice.model.SubmissionStatClientSearch;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface SubmissionStatClientUseCase {
    Page<SubmissionStatClient> findAll(SubmissionStatClientSearch search, Pageable pageable);

    List<SubmissionStatClient> findOptions();

    void create(SubmissionStatClient client);

    void update(SubmissionStatClient client);
}
