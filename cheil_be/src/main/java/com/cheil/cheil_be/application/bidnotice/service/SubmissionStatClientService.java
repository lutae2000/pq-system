package com.cheil.cheil_be.application.bidnotice.service;

import static com.cheil.cheil_be.application.common.validation.InputValues.nonNegative;
import static com.cheil.cheil_be.application.common.validation.InputValues.requireNonNull;
import static com.cheil.cheil_be.application.common.validation.InputValues.requiredText;

import com.cheil.cheil_be.application.bidnotice.model.SubmissionStatClient;
import com.cheil.cheil_be.application.bidnotice.model.SubmissionStatClientSearch;
import com.cheil.cheil_be.application.bidnotice.port.in.SubmissionStatClientUseCase;
import com.cheil.cheil_be.application.bidnotice.port.out.SubmissionStatClientRepository;
import com.cheil.cheil_be.application.common.exception.ApplicationException;
import com.cheil.cheil_be.application.common.port.out.CurrentActorPort;
import com.cheil.cheil_be.common.text.StringValues;
import java.time.Clock;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class SubmissionStatClientService implements SubmissionStatClientUseCase {
    private final SubmissionStatClientRepository repository;
    private final CurrentActorPort currentActorPort;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public Page<SubmissionStatClient> findAll(SubmissionStatClientSearch search, Pageable pageable) {
        requireNonNull(search, "조회 조건이 필요합니다.");
        return repository.findAll(new SubmissionStatClientSearch(StringValues.trimToNull(search.keyword()), search.enabled()), pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public List<SubmissionStatClient> findOptions() {
        return repository.findOptions();
    }

    @Override
    @Transactional
    public void create(SubmissionStatClient client) {
        var normalized = normalize(client);
        var now = clock.instant();
        var actor = currentActorPort.currentActor();
        if (!repository.insert(new SubmissionStatClient(normalized.code(), normalized.clientName(), normalized.sortOrder(), normalized.enabled(),
                now, actor, now, actor))) {
            throw ApplicationException.conflict("이미 등록된 발주처 코드입니다.");
        }
    }

    @Override
    @Transactional
    public void update(SubmissionStatClient client) {
        var normalized = normalize(client);
        if (!repository.update(new SubmissionStatClient(normalized.code(), normalized.clientName(), normalized.sortOrder(), normalized.enabled(),
                null, null, null, currentActorPort.currentActor()))) {
            throw ApplicationException.notFound("제출현황 통계 발주처를 찾을 수 없습니다.");
        }
    }

    private SubmissionStatClient normalize(SubmissionStatClient client) {
        requireNonNull(client, "발주처 정보가 필요합니다.");
        return new SubmissionStatClient(
                requiredText(client.code(), SubmissionStatClient.CODE_MAX_LENGTH, "코드"),
                requiredText(client.clientName(), SubmissionStatClient.NAME_MAX_LENGTH, "발주처명"),
                nonNegative(client.sortOrder(), "정렬순서"),
                client.enabled());
    }
}
