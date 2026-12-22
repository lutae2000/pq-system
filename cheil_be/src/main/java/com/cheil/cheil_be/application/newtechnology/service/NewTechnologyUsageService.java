package com.cheil.cheil_be.application.newtechnology.service;

import static com.cheil.cheil_be.application.common.validation.InputValues.basicDate;
import static com.cheil.cheil_be.application.common.validation.InputValues.nonNegative;
import static com.cheil.cheil_be.common.text.StringValues.trimToNull;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cheil.cheil_be.application.common.exception.ApplicationException;
import com.cheil.cheil_be.application.common.port.out.CurrentActorPort;
import com.cheil.cheil_be.application.common.validation.InputValues;
import com.cheil.cheil_be.application.newtechnology.model.NewTechnologyUsageCommand;
import com.cheil.cheil_be.application.newtechnology.model.NewTechnologyUsageSearch;
import com.cheil.cheil_be.application.newtechnology.model.NewTechnologyUsageView;
import com.cheil.cheil_be.application.newtechnology.port.in.NewTechnologyUsageUseCase;
import com.cheil.cheil_be.application.newtechnology.port.out.NewTechnologyUsageRepository;
import com.cheil.cheil_be.common.file.FileAttachmentService;
import com.cheil.cheil_be.common.text.StringValues;

@Service
@RequiredArgsConstructor
public class NewTechnologyUsageService implements NewTechnologyUsageUseCase {

    private static final int CODE_MAX_LENGTH = 100;
    private static final int TITLE_MAX_LENGTH = 500;
    private static final BigDecimal USAGE_COUNT_UPPER_BOUND = BigDecimal.TEN.pow(10);
    private static final String ATTACHMENT_OWNER_TYPE = "NEW_TECHNOLOGY_USAGE";

    private final CurrentActorPort currentActorPort;
    private final FileAttachmentService fileAttachmentService;
    private final NewTechnologyUsageRepository repository;

    @Override
    @Transactional(readOnly = true)
    public Page<NewTechnologyUsageView> findAll(
            NewTechnologyUsageSearch search, Pageable pageable) {
        if (search == null || pageable == null) {
            throw ApplicationException.badRequest("검색 조건과 페이지 정보는 필수입니다.");
        }
        String referenceNoticeDate = basicDate(search.referenceNoticeDate(), "referenceNoticeDate", false);
        if (referenceNoticeDate == null) {
            referenceNoticeDate = LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE);
        }
        return repository.findAll(new NewTechnologyUsageSearch(
                trimToNull(search.keyword()),
                trimToNull(search.designationNo()),
                trimToNull(search.client()),
                trimToNull(search.workCategory()),
                trimToNull(search.technologyType()),
                basicDate(search.noticeDateFrom(), "noticeDateFrom", false),
                basicDate(search.noticeDateTo(), "noticeDateTo", false),
                referenceNoticeDate
        ), pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public NewTechnologyUsageView findById(Long id) {
        requireId(id);
        return repository.findById(id)
                .orElseThrow(() -> ApplicationException.notFound("신기술 활용실적을 찾을 수 없습니다."));
    }

    @Override
    @Transactional
    public NewTechnologyUsageView create(NewTechnologyUsageCommand command) {
        NewTechnologyUsageCommand normalized = normalize(command);
        Long id = repository.create(normalized, currentActorPort.currentActor());
        return findById(id);
    }

    @Override
    @Transactional
    public NewTechnologyUsageView update(Long id, NewTechnologyUsageCommand command) {
        requireId(id);
        NewTechnologyUsageCommand normalized = normalize(command);
        if (repository.update(id, normalized, currentActorPort.currentActor()) != 1) {
            throw ApplicationException.notFound("신기술 활용실적을 찾을 수 없습니다.");
        }
        return findById(id);
    }

    @Override
    @Transactional
    public void delete(Long id) {
        requireId(id);
        if (repository.delete(id) != 1) {
            throw ApplicationException.notFound("신기술 활용실적을 찾을 수 없습니다.");
        }
        fileAttachmentService.deleteAll(ATTACHMENT_OWNER_TYPE, String.valueOf(id));
    }

    private NewTechnologyUsageCommand normalize(NewTechnologyUsageCommand command) {
        if (command == null) {
            throw ApplicationException.badRequest("요청 본문은 필수입니다.");
        }
        String designationNo = InputValues.requiredText(command.designationNo(), CODE_MAX_LENGTH, "designationNo");
        String title = InputValues.requiredText(command.title(), TITLE_MAX_LENGTH, "title");
        String workCategory = trimToNull(command.workCategory());
        if (workCategory != null && !java.util.Set.of("설계", "감리", "건축").contains(workCategory)) {
            throw ApplicationException.badRequest("workCategory는 설계, 감리, 건축 중 하나여야 합니다.");
        }
        String technologyType = trimToNull(command.technologyType());
        if (technologyType != null && !java.util.Set.of("신기술", "특허").contains(technologyType)) {
            throw ApplicationException.badRequest("technologyType은 신기술, 특허 중 하나여야 합니다.");
        }
        InputValues.validateMaxLength(StringValues.normalize(command.client()), 300, "client");
        BigDecimal usageCount = command.usageCount();
        if (usageCount != null && (usageCount.signum() <= 0 || usageCount.scale() > 1
                || usageCount.compareTo(USAGE_COUNT_UPPER_BOUND) >= 0)) {
            throw ApplicationException.badRequest("건수는 정수부 10자리, 소수점 한 자리까지의 양수여야 합니다.");
        }
        nonNegative(command.amountThousand(), "amountThousand");
        nonNegative(command.score(), "score");
        nonNegative(command.weight(), "weight");
        nonNegative(command.disasterPreventionScore(), "disasterPreventionScore");

        return new NewTechnologyUsageCommand(
                designationNo,
                title,
                trimToNull(command.developers()),
                trimToNull(command.projectName()),
                trimToNull(command.client()),
                workCategory,
                technologyType,
                basicDate(command.noticeDate(), "noticeDate", false),
                basicDate(command.usageExpirationDate(), "usageExpirationDate", false),
                usageCount,
                command.amountThousand(),
                command.score(),
                trimToNull(command.summary()),
                command.weight(),
                command.disasterPreventionScore(),
                trimToNull(command.remark())
        );
    }

    private void requireId(Long id) {
        if (id == null || id <= 0) {
            throw ApplicationException.badRequest("id는 1 이상의 값이어야 합니다.");
        }
    }
}
