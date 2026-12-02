package com.cheil.cheil_be.application.bidnotice.port.in;

import com.cheil.cheil_be.application.bidnotice.model.SubmissionStatClient;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface SubmissionStatClientUseCase {
    Page<SubmissionStatClient> findAll(Pageable pageable);

    List<SubmissionStatClient> findOptions();

    void create(SubmissionStatClient client);

    void update(SubmissionStatClient client);
}
