package com.cheil.cheil_be.application.department.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.Mockito.mock;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.junit.jupiter.MockitoExtension;

import com.cheil.cheil_be.application.common.exception.ApplicationErrorType;
import com.cheil.cheil_be.application.common.exception.ApplicationException;
import com.cheil.cheil_be.application.department.port.in.DepartmentUpsertCommand;
import com.cheil.cheil_be.application.department.port.out.DepartmentRepository;
import com.cheil.cheil_be.domain.department.Department;

@ExtendWith(MockitoExtension.class)
class DepartmentAdminServiceTest {

    private final InMemoryDepartmentRepository repository = new InMemoryDepartmentRepository();
    private final DepartmentCacheService departmentCacheService = mock(DepartmentCacheService.class);
    private final DepartmentAdminService service = new DepartmentAdminService(
            repository,
            departmentCacheService,
            Clock.fixed(Instant.parse("2026-06-18T00:00:00Z"), ZoneOffset.UTC),
            () -> "E0001"
    );

    @Test
    void createRejectsOverlongValuesBeforeJpaCommit() {
        Throwable thrown = catchThrowable(() -> service.create(new DepartmentUpsertCommand(
                "D".repeat(21),
                "\uBD80\uC11C",
                true,
                "2999-12-31",
                null,
                "admin",
                "admin",
                "0001",
                false,
                null
        )));

        assertThat(thrown).isInstanceOf(ApplicationException.class);
        ApplicationException ex = (ApplicationException) thrown;
        assertThat(ex.errorType()).isEqualTo(ApplicationErrorType.BAD_REQUEST);
        assertThat(ex.getMessage()).contains("deptCode");
        assertThat(repository.savedCount()).isZero();
    }

    @Test
    void createStoresValidDepartment() {
        Department created = service.create(new DepartmentUpsertCommand(
                "D001",
                "\uBD80\uC11C",
                true,
                "2999-12-31",
                null,
                "admin",
                "admin",
                "0001",
                false,
                null
        ));

        assertThat(created.deptCode()).isEqualTo("D001");
        assertThat(created.parentDeptCode()).isNull();
        assertThat(created.deptLevel()).isEqualTo(1);
        assertThat(repository.savedCount()).isEqualTo(1);
    }

    @Test
    void moveReordersSiblingsAndPreservesTheMovedSubtree() {
        putDepartment("A", null, "1");
        putDepartment("B", null, "2");
        putDepartment("B1", "B", "8");
        putDepartment("A1", "A", "4");

        service.move("B", "A", "A1", false);

        assertThat(repository.departments.get("B").parentDeptCode()).isEqualTo("A");
        assertThat(repository.departments.get("B").deptLevel()).isEqualTo(2);
        assertThat(repository.departments.get("B").sortSeq()).isEqualTo("0001");
        assertThat(repository.departments.get("A1").sortSeq()).isEqualTo("0002");
        assertThat(repository.departments.get("B1").parentDeptCode()).isEqualTo("B");
        assertThat(repository.departments.get("B1").deptLevel()).isEqualTo(3);
    }

    @Test
    void updatingParentRecalculatesLevelsForDescendants() {
        putDepartment("A", null, "1");
        putDepartment("B", "A", "1");
        putDepartment("B1", "B", "1");

        var updated = service.update("B", new DepartmentUpsertCommand(
                "B", "B", true, null, null, null, null, "1", false, null));

        assertThat(updated.parentDeptCode()).isNull();
        assertThat(updated.deptLevel()).isEqualTo(1);
        assertThat(repository.departments.get("B1").deptLevel()).isEqualTo(2);
    }

    @Test
    void moveRejectsCyclesAndBranchesThatWouldExceedThreeLevels() {
        putDepartment("A", null, "1");
        putDepartment("A1", "A", "1");
        putDepartment("B", null, "2");
        putDepartment("B1", "B", "1");

        assertThat(catchThrowable(() -> service.move("A", "A1", null, false)))
                .isInstanceOf(ApplicationException.class).hasMessageContaining("순환");
        assertThat(catchThrowable(() -> service.move("B", "A1", null, false)))
                .isInstanceOf(ApplicationException.class).hasMessageContaining("3단계");
        assertThat(repository.departments.get("B").parentDeptCode()).isNull();
    }

    private void putDepartment(String code, String parent, String order) {
        int level = parent == null ? 1 : repository.departments.get(parent).deptLevel() + 1;
        repository.put(new Department(code, code, true, null, parent, null, null,
                null, null, order, false, null, level));
    }

    @Test
    void updatePreservesCreatorAndRecordsCurrentEmployee() {
        repository.put(new Department(
                "DSR000",
                "\uB4F1\uB85D\uC870\uC9C1",
                true,
                null,
                null,
                "LEGACY-TOO-LONG",
                Instant.parse("2026-06-18T00:00:00Z"),
                "OLD",
                Instant.parse("2026-06-18T00:00:00Z"),
                "1",
                false,
                null,
                1
        ));

        Department updated = service.update("DSR000", new DepartmentUpsertCommand(
                "DSR000",
                "\uB3C4\uB85C\uC0AC\uC5C5\uBD80 \uD14C\uC2A4\uD2B8",
                true,
                "2999-12-31",
                null,
                "F0000",
                "F0000",
                "1",
                false,
                "DSR000"
        ));

        assertThat(updated.inputDutyId()).isEqualTo("LEGACY-TOO-LONG");
        assertThat(updated.chgDutyId()).isEqualTo("E0001");
    }

    @Test
    void updateRejectsMismatchedPathAndBodyDeptCode() {
        repository.put(new Department(
                "DSR000",
                "\uB4F1\uB85D\uC870\uC9C1",
                true,
                null,
                null,
                "F0000",
                Instant.parse("2026-06-18T00:00:00Z"),
                "F0000",
                Instant.parse("2026-06-18T00:00:00Z"),
                "1",
                false,
                null,
                1
        ));

        Throwable thrown = catchThrowable(() -> service.update("DSR000", new DepartmentUpsertCommand(
                "DSR999",
                "\uB3C4\uB85C\uC0AC\uC5C5\uBD80 \uD14C\uC2A4\uD2B8",
                true,
                "2999-12-31",
                null,
                "F0000",
                "F0000",
                "1",
                false,
                "DSR000"
        )));

        assertThat(thrown).isInstanceOf(ApplicationException.class);
        ApplicationException ex = (ApplicationException) thrown;
        assertThat(ex.errorType()).isEqualTo(ApplicationErrorType.BAD_REQUEST);
    }

    private static final class InMemoryDepartmentRepository implements DepartmentRepository {

        private final Map<String, Department> departments = new HashMap<>();

        @Override
        public void lockForHierarchyWrite() {
        }

        @Override
        public List<Department> findAll() {
            return departments.values().stream().toList();
        }

        @Override
        public Optional<Department> findByDeptCode(String deptCode) {
            return Optional.ofNullable(departments.get(deptCode));
        }

        @Override
        public boolean existsByDeptCode(String deptCode) {
            return departments.containsKey(deptCode);
        }

        @Override
        public Department save(Department department) {
            departments.put(department.deptCode(), department);
            return department;
        }

        int savedCount() {
            return departments.size();
        }

        void put(Department department) {
            departments.put(department.deptCode(), department);
        }
    }
}
