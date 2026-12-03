package com.cheil.cheil_be.adapter.out.persistence.department;

import java.util.List;
import java.util.Optional;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import com.cheil.cheil_be.application.department.port.out.DepartmentRepository;
import com.cheil.cheil_be.domain.department.Department;

@Repository
@RequiredArgsConstructor
public class DepartmentJpaRepository implements DepartmentRepository {

    private final JpaDepartmentRepository jpaDepartmentRepository;
    private final JdbcTemplate jdbcTemplate;

    @Override
    public void lockForHierarchyWrite() {
        jdbcTemplate.execute("LOCK TABLE department IN SHARE ROW EXCLUSIVE MODE");
    }

    @Override
    public List<Department> findAll() {
        return jpaDepartmentRepository.findAll().stream()
                .map(DepartmentEntity::toDomain)
                .toList();
    }

    @Override
    public Optional<Department> findByDeptCode(String deptCode) {
        return jpaDepartmentRepository.findById(deptCode).map(DepartmentEntity::toDomain);
    }

    @Override
    public boolean existsByDeptCode(String deptCode) {
        return jpaDepartmentRepository.existsById(deptCode);
    }

    @Override
    @Transactional
    public Department save(Department department) {
        return jpaDepartmentRepository.findById(department.deptCode())
                .map(existing -> {
                    existing.updateFrom(department);
                    return existing.toDomain();
                })
                .orElseGet(() -> jpaDepartmentRepository.save(DepartmentEntity.from(department)).toDomain());
    }
}
