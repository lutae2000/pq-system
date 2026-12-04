package com.cheil.cheil_be.application.department.service;

import java.time.Clock;
import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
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
        int level = calculateLevels(departmentsByCode(), deptCode, command.parentDeptCode()).get(deptCode);
        return saveAndEvict(command.toDomain(null, level, Instant.now(clock), currentActorPort.currentActor()));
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
        Instant now = Instant.now(clock);
        String actor = currentActorPort.currentActor();
        if (Objects.equals(existing.parentDeptCode(), command.parentDeptCode())) {
            return saveAndEvict(command.toDomain(existing, existing.deptLevel(), now, actor));
        }
        var departments = departmentsByCode();
        var levels = calculateLevels(departments, normalizedDeptCode, command.parentDeptCode());
        Department saved = saveAndEvict(command.toDomain(existing, levels.get(normalizedDeptCode), now, actor));
        saveDescendantLevels(departments, levels, normalizedDeptCode, now, actor);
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
        var levels = calculateLevels(departments, deptCode, parentCode);

        var siblings = departments.values().stream()
                .filter(item -> !item.deptCode().equals(deptCode))
                .filter(item -> Objects.equals(parentCode, item.parentDeptCode()))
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
            String parent = item == moving ? parentCode : item.parentDeptCode();
            int level = item == moving ? levels.get(deptCode) : item.deptLevel();
            if (!order.equals(item.sortSeq()) || !Objects.equals(parent, item.parentDeptCode()) || level != item.deptLevel()) {
                saveAndEvict(item.withPosition(parent, order, level, now, actor));
            }
        }
        saveDescendantLevels(departments, levels, deptCode, now, actor);
    }

    private void saveDescendantLevels(Map<String, Department> departments, Map<String, Integer> levels,
                                      String deptCode, Instant now, String actor) {
        levels.forEach((code, level) -> {
            var child = departments.get(code);
            if (!code.equals(deptCode) && child.deptLevel() != level) {
                saveAndEvict(child.withPosition(child.parentDeptCode(), child.sortSeq(), level, now, actor));
            }
        });
    }

    private Department saveAndEvict(Department department) {
        var saved = departmentRepository.save(department);
        departmentCacheService.refreshAfterCommit(saved, departmentRepository::findAll);
        return saved;
    }

    private Map<String, Department> departmentsByCode() {
        return departmentRepository.findAll().stream()
                .collect(Collectors.toMap(Department::deptCode, Function.identity()));
    }

    private static Map<String, Integer> calculateLevels(Map<String, Department> departments, String deptCode, String parentCode) {
        var visited = new HashSet<String>();
        visited.add(deptCode);
        int depth = 1;
        String parent = parentCode;
        while (parent != null) {
            if (!visited.add(parent)) {
                throw ApplicationException.badRequest("하위 부서 아래로 이동하거나 순환 관계를 만들 수 없습니다.");
            }
            var item = departments.get(parent);
            if (item == null) {
                throw ApplicationException.badRequest("상위 부서를 찾을 수 없습니다.");
            }
            depth++;
            parent = item.parentDeptCode();
        }
        var levels = new HashMap<String, Integer>();
        collectLevels(departments, levels, deptCode, depth);
        return levels;
    }

    private static void collectLevels(Map<String, Department> departments, Map<String, Integer> levels, String deptCode, int depth) {
        if (depth > MAX_DEPTH) {
            throw ApplicationException.badRequest("부서는 최대 3단계까지 구성할 수 있습니다.");
        }
        levels.put(deptCode, depth);
        for (var child : departments.values()) {
            if (deptCode.equals(child.parentDeptCode())) {
                collectLevels(departments, levels, child.deptCode(), depth + 1);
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
                || StringValues.containsIgnoreCase(item.parentDeptCode(), keyword)
                || StringValues.containsIgnoreCase(item.inputDutyId(), keyword)
                || StringValues.containsIgnoreCase(item.chgDutyId(), keyword)
                || StringValues.containsIgnoreCase(item.sortSeq(), keyword)
                || StringValues.containsIgnoreCase(item.costDept(), keyword)
                || StringValues.containsIgnoreCase(item.terminateDate() == null ? "" : item.terminateDate().format(DATE_FORMATTER), keyword)
                || StringValues.containsIgnoreCase(item.inputDate() == null ? "" : item.inputDate().toString(), keyword)
                || StringValues.containsIgnoreCase(item.chgDate() == null ? "" : item.chgDate().toString(), keyword);
    }

}
