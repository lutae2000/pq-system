package com.cheil.cheil_be.application.department.service;

import java.time.Clock;
import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cheil.cheil_be.application.common.exception.ApplicationException;
import com.cheil.cheil_be.application.common.port.out.CurrentActorPort;
import com.cheil.cheil_be.application.common.validation.InputValues;
import com.cheil.cheil_be.application.department.port.in.DepartmentSearchCondition;
import com.cheil.cheil_be.application.department.port.in.DepartmentUpsertCommand;
import com.cheil.cheil_be.application.department.port.in.DepartmentUseCase;
import com.cheil.cheil_be.application.department.port.out.DepartmentRepository;
import com.cheil.cheil_be.common.text.StringValues;
import com.cheil.cheil_be.domain.department.Department;

@Service
@RequiredArgsConstructor
public class DepartmentAdminService implements DepartmentUseCase {

    private static final DateTimeFormatter DATE_FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM-dd");
    private static final int MAX_DEPTH = 3;
    private static final Comparator<Department> POSITION_ORDER = Comparator
            .comparingLong((Department department) -> numericOrder(department.sortSeq()))
            .thenComparing(Department::sortSeq)
            .thenComparing(Department::deptCode);
    private final DepartmentRepository departmentRepository;
    private final DepartmentCacheService departmentCacheService;
    private final Clock clock;
    private final CurrentActorPort currentActorPort;

    @Override
    @Transactional(readOnly = true)
    public List<Department> findAll(DepartmentSearchCondition condition) {
        String keyword = condition == null ? "" : StringValues.normalize(condition.keyword()).toLowerCase(Locale.ROOT);
        Boolean useYn = condition == null ? null : condition.useYn();

        return departmentCacheService.getOrLoadAll(departmentRepository::findAll).stream()
                .filter(item -> matchesKeyword(item, keyword))
                .filter(item -> useYn == null || useYn == item.useYn())
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public Department findByDeptCode(String deptCode) {
        String normalizedDeptCode = InputValues.requiredText(deptCode, "deptCode");
        return departmentCacheService.getOrLoadByDeptCode(
                        normalizedDeptCode,
                        () -> departmentRepository.findByDeptCode(normalizedDeptCode))
                .orElseThrow(() -> ApplicationException.notFound("부서를 찾을 수 없습니다."));
    }

    @Override
    @Transactional
    public Department create(DepartmentUpsertCommand command) {
        InputValues.requireNonNull(command, "요청 본문은 필수입니다.");
        String deptCode = command.deptCode();
        departmentRepository.lockForHierarchyWrite();
        if (departmentRepository.existsByDeptCode(deptCode)) {
            throw ApplicationException.conflict("이미 존재하는 부서 코드입니다.");
        }
        validatePosition(departmentsByCode(), deptCode, command.headquarterCode());
        Department saved = departmentRepository.save(command.toDomain(null, Instant.now(clock), currentActorPort.currentActor()));
        departmentCacheService.refreshAfterCommit(saved, departmentRepository::findAll);
        return saved;
    }

    @Override
    @Transactional
    public Department update(String deptCode, DepartmentUpsertCommand command) {
        InputValues.requireNonNull(command, "요청 본문은 필수입니다.");
        String normalizedDeptCode = InputValues.requiredText(deptCode, "deptCode");
        departmentRepository.lockForHierarchyWrite();
        Department existing = departmentRepository.findByDeptCode(normalizedDeptCode)
                .orElseThrow(() -> ApplicationException.notFound("부서를 찾을 수 없습니다."));

        String requestedDeptCode = StringValues.normalize(command.deptCode());
        if (!requestedDeptCode.isBlank() && !normalizedDeptCode.equals(requestedDeptCode)) {
            throw ApplicationException.badRequest("path deptCode와 body deptCode가 일치해야 합니다.");
        }
        if (!existing.headquarterCode().equals(command.headquarterCode())) {
            validatePosition(departmentsByCode(), normalizedDeptCode, command.headquarterCode());
        }
        Department saved = departmentRepository.save(command.toDomain(existing, Instant.now(clock), currentActorPort.currentActor()));
        departmentCacheService.refreshAfterCommit(saved, departmentRepository::findAll);
        return saved;
    }

    @Override
    @Transactional
    public void move(String deptCode, String parentCode, String siblingCode, boolean after) {
        departmentRepository.lockForHierarchyWrite();
        var departments = departmentsByCode();
        var moving = departments.get(deptCode);
        if (moving == null) {
            throw ApplicationException.notFound("이동할 부서를 찾을 수 없습니다.");
        }
        if (deptCode.equals(parentCode)) {
            throw ApplicationException.badRequest("자기 자신을 상위 부서로 지정할 수 없습니다.");
        }
        String newParent = parentCode == null ? deptCode : parentCode;
        validatePosition(departments, deptCode, newParent);

        var siblings = departments.values().stream()
                .filter(item -> !item.deptCode().equals(deptCode))
                .filter(item -> java.util.Objects.equals(parentCode, parentOf(departments, item)))
                .sorted(POSITION_ORDER)
                .collect(Collectors.toCollection(ArrayList::new));
        int index = siblings.size();
        if (siblingCode != null) {
            index = 0;
            while (index < siblings.size() && !siblings.get(index).deptCode().equals(siblingCode)) {
                index++;
            }
            if (index == siblings.size()) {
                throw ApplicationException.badRequest("기준 부서의 위치가 바뀌었습니다. 목록을 다시 조회해 주세요.");
            }
            if (after) index++;
        }
        siblings.add(index, moving);
        Instant now = Instant.now(clock);
        String actor = currentActorPort.currentActor();
        for (int i = 0; i < siblings.size(); i++) {
            var item = siblings.get(i);
            String order = String.format(Locale.ROOT, "%04d", i + 1);
            String parent = item == moving ? newParent : item.headquarterCode();
            if (!order.equals(item.sortSeq()) || !parent.equals(item.headquarterCode())) {
                var saved = departmentRepository.save(item.withPosition(parent, order, now, actor));
                departmentCacheService.refreshAfterCommit(saved, departmentRepository::findAll);
            }
        }
    }

    private Map<String, Department> departmentsByCode() {
        return departmentRepository.findAll().stream()
                .collect(Collectors.toMap(Department::deptCode, Function.identity()));
    }

    private static String parentOf(Map<String, Department> departments, Department item) {
        String parent = item.headquarterCode().trim();
        return parent.equals(item.deptCode()) || !departments.containsKey(parent) ? null : parent;
    }

    private static void validatePosition(Map<String, Department> departments, String deptCode, String parentCode) {
        var visited = new HashSet<String>();
        visited.add(deptCode);
        int depth = 1;
        String parent = deptCode.equals(parentCode) ? null : parentCode;
        while (parent != null) {
            if (!visited.add(parent)) {
                throw ApplicationException.badRequest("하위 부서 아래로 이동하거나 순환 관계를 만들 수 없습니다.");
            }
            var item = departments.get(parent);
            if (item == null) {
                throw ApplicationException.badRequest("상위 부서를 찾을 수 없습니다.");
            }
            depth++;
            parent = parentOf(departments, item);
        }
        validateChildren(departments, deptCode, depth);
    }

    private static void validateChildren(Map<String, Department> departments, String deptCode, int depth) {
        if (depth > MAX_DEPTH) {
            throw ApplicationException.badRequest("부서는 최대 3단계까지 구성할 수 있습니다.");
        }
        for (var child : departments.values()) {
            if (deptCode.equals(parentOf(departments, child))) {
                validateChildren(departments, child.deptCode(), depth + 1);
            }
        }
    }

    private static long numericOrder(String value) {
        try {
            return Long.parseLong(value.trim());
        } catch (NumberFormatException ignored) {
            return Long.MAX_VALUE;
        }
    }

    private static boolean matchesKeyword(Department item, String keyword) {
        if (keyword == null || keyword.isBlank()) {
            return true;
        }

        return StringValues.containsIgnoreCase(item.deptCode(), keyword)
                || StringValues.containsIgnoreCase(item.deptName(), keyword)
                || StringValues.containsIgnoreCase(item.deptDiv(), keyword)
                || StringValues.containsIgnoreCase(item.projDiv(), keyword)
                || StringValues.containsIgnoreCase(item.headquarterCode(), keyword)
                || StringValues.containsIgnoreCase(item.inputDutyId(), keyword)
                || StringValues.containsIgnoreCase(item.chgDutyId(), keyword)
                || StringValues.containsIgnoreCase(item.sortSeq(), keyword)
                || StringValues.containsIgnoreCase(item.costDept(), keyword)
                || StringValues.containsIgnoreCase(item.terminateDate() == null ? "" : item.terminateDate().format(DATE_FORMATTER), keyword)
                || StringValues.containsIgnoreCase(item.inputDate() == null ? "" : item.inputDate().toString(), keyword)
                || StringValues.containsIgnoreCase(item.chgDate() == null ? "" : item.chgDate().toString(), keyword);
    }

}
