package com.cheil.cheil_be.adapter.out.persistence.workoverlap.contract;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.cheil.cheil_be.application.common.exception.ApplicationErrorType;
import com.cheil.cheil_be.application.common.exception.ApplicationException;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineer;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineerSaveCommand;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;

class WorkOverlapContractEngineerRepositoryAdapterTest {
    @Test
    @EnabledIfEnvironmentVariable(named = "WORK_OVERLAP_ENGINEER_TEST_JDBC_URL", matches = ".+")
    void assignsIdsToExistingRowsAndKeepsTheIdWhenSequenceChanges() {
        // The opt-in test uses a fresh PostgreSQL database owned by the test runner.
        var dataSource = new DriverManagerDataSource(System.getenv("WORK_OVERLAP_ENGINEER_TEST_JDBC_URL"));
        var jdbc = new JdbcTemplate(dataSource);
        jdbc.execute("CREATE SCHEMA cheileng");
        jdbc.execute("""
                CREATE TABLE cheileng.work_overlap_contract_engineers (
                    contract_no varchar(8) NOT NULL,
                    engr_id varchar(50) NOT NULL,
                    field varchar(100),
                    participation_date varchar(8),
                    participation_end_date varchar(8),
                    participation_type varchar(100),
                    pq_target_yn boolean NOT NULL DEFAULT false,
                    remark text,
                    created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    created_id varchar(100),
                    last_changed_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    last_changed_id varchar(100)
                )
                """);
        jdbc.execute("CREATE TABLE cheileng.pq_engineer_master (engr_id text PRIMARY KEY, namekor text, birthday text, propart text, retireyn text)");
        jdbc.update("INSERT INTO cheileng.pq_engineer_master (engr_id, retireyn) VALUES ('E1', 'N'), ('E2', 'Y')");
        jdbc.update("""
                INSERT INTO cheileng.work_overlap_contract_engineers
                    (contract_no, engr_id, participation_date, participation_end_date, last_changed_at, last_changed_id)
                VALUES ('C1', 'E1', '20261101', '20261115', '2026-11-16 09:00', 'original'),
                       ('C1', 'E1', '20261101', '20261115', '2026-11-17 09:00', 'latest'),
                       ('C1', 'E1', '20261101', '20261130', '2026-11-18 09:00', 'conflicting'),
                       ('C1', 'E2', '20261116', '20261130', '2026-11-19 09:00', 'other')
                """);
        new ResourceDatabasePopulator(
                new ClassPathResource("db/migration/V137__add_work_overlap_engineer_sequence.sql"),
                new ClassPathResource("db/migration/V142__add_work_overlap_contract_engineer_id.sql")
        ).execute(dataSource);
        dataSource.setSchema("cheileng");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM cheileng.work_overlap_contract_engineers", Integer.class))
                .isEqualTo(4);
        assertThat(jdbc.queryForList("""
                SELECT sequence_no FROM cheileng.work_overlap_contract_engineers
                WHERE contract_no = 'C1' AND engr_id = 'E1' ORDER BY sequence_no
                """, Integer.class)).containsExactly(1, 2, null);

        var repository = new WorkOverlapContractEngineerRepositoryAdapter(JdbcClient.create(dataSource));
        var initial = repository.findByContractNo("C1");
        assertThat(initial).extracting(WorkOverlapContractEngineer::id).doesNotContain(0L).doesNotHaveDuplicates();
        assertThat(initial).filteredOn(row -> "E1".equals(row.engineerId()))
                .extracting(WorkOverlapContractEngineer::retired).containsOnly(false);
        assertThat(initial).filteredOn(row -> "E2".equals(row.engineerId()))
                .extracting(WorkOverlapContractEngineer::retired).containsExactly(true);
        long targetId = initial.stream().filter(row -> Integer.valueOf(1).equals(row.sequenceNo())).findFirst().orElseThrow().id();
        long otherId = initial.stream().filter(row -> "E2".equals(row.engineerId())).findFirst().orElseThrow().id();
        assertThat(repository.update(targetId, "E1", new WorkOverlapContractEngineerSaveCommand(
                "C1", "E1", 3, null, "20261120", "20261205", null, false, null, "actor"
        ))).isTrue();
        var updated = repository.findByContractNo("C1");
        assertThat(repository.findById("C1", targetId)).hasValueSatisfying(row -> {
            assertThat(row.sequenceNo()).isEqualTo(3);
            assertThat(row.participationDate()).isEqualTo("2026-11-20");
            assertThat(row.participationEndDate()).isEqualTo("2026-12-05");
        });

        var duplicate = new WorkOverlapContractEngineerSaveCommand(
                "C1", "E1", 3, null, null, null, null, false, null, "actor"
        );
        var duplicateReplacement = new WorkOverlapContractEngineerSaveCommand(
                "C1", "E1", 3, null, null, null, null, false, null, "actor"
        );
        assertThatThrownBy(() -> repository.create(duplicate))
                .isInstanceOfSatisfying(ApplicationException.class,
                        failure -> assertThat(failure.errorType()).isEqualTo(ApplicationErrorType.CONFLICT));
        assertThatThrownBy(() -> repository.update(otherId, "E2", duplicateReplacement))
                .isInstanceOfSatisfying(ApplicationException.class,
                        failure -> assertThat(failure.errorType()).isEqualTo(ApplicationErrorType.CONFLICT));
        assertThat(repository.findByContractNo("C1")).containsExactlyElementsOf(updated);

        long createdId = repository.create(new WorkOverlapContractEngineerSaveCommand(
                "C2", "E1", 1, null, null, null, null, false, null, "actor"
        ));
        assertThat(repository.findById("C2", createdId)).hasValueSatisfying(row -> assertThat(row.engineerId()).isEqualTo("E1"));
        assertThat(repository.delete("C1", createdId)).isFalse();
        assertThat(repository.delete("C1", targetId)).isTrue();
        assertThat(repository.findByContractNo("C1")).hasSize(3);
    }
}
