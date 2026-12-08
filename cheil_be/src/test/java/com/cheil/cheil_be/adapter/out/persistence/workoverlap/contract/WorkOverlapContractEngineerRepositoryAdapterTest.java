package com.cheil.cheil_be.adapter.out.persistence.workoverlap.contract;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.cheil.cheil_be.application.common.exception.ApplicationErrorType;
import com.cheil.cheil_be.application.common.exception.ApplicationException;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineer;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineerSaveCommand;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.FlywayException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

class WorkOverlapContractEngineerRepositoryAdapterTest {
    @Test
    @EnabledIfEnvironmentVariable(named = "WORK_OVERLAP_ENGINEER_TEST_JDBC_URL", matches = ".+")
    void restoresAssignmentKeyAndAllowsDateUpdatesAfterDeduplicatingIdenticalRows() {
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
        jdbc.execute("CREATE TABLE cheileng.pq_engineer_master (engr_id text PRIMARY KEY, namekor text, birthday text, propart text)");
        jdbc.update("""
                INSERT INTO cheileng.work_overlap_contract_engineers
                    (contract_no, engr_id, participation_date, participation_end_date, last_changed_at, last_changed_id)
                VALUES ('C1', 'E1', '20261101', '20261115', '2026-11-16 09:00', 'original'),
                       ('C1', 'E1', '20261101', '20261115', '2026-11-17 09:00', 'latest'),
                       ('C1', 'E1', '20261101', '20261130', '2026-11-18 09:00', 'conflicting'),
                       ('C1', 'E2', '20261116', '20261130', '2026-11-19 09:00', 'other')
                """);
        var flyway = Flyway.configure()
                .dataSource(dataSource)
                .defaultSchema("cheileng")
                .baselineOnMigrate(true)
                .baselineVersion("136")
                .load();

        assertThatThrownBy(flyway::migrate)
                .isInstanceOf(FlywayException.class)
                .hasStackTraceContaining("Conflicting participation details");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM cheileng.work_overlap_contract_engineers", Integer.class))
                .isEqualTo(4);

        jdbc.update("DELETE FROM cheileng.work_overlap_contract_engineers WHERE last_changed_id = 'conflicting'");
        flyway.migrate();
        assertThat(jdbc.queryForObject("""
                SELECT last_changed_id FROM cheileng.work_overlap_contract_engineers
                WHERE contract_no = 'C1' AND engr_id = 'E1'
                """, String.class)).isEqualTo("latest");

        var repository = new WorkOverlapContractEngineerRepositoryAdapter(JdbcClient.create(dataSource));
        assertThat(repository.update(new WorkOverlapContractEngineerSaveCommand(
                "C1", "E1", "E1", null, "20261120", "20261205", null, false, null, "actor"
        ))).isTrue();
        var updated = repository.findByContractNo("C1");
        assertThat(updated).extracting(WorkOverlapContractEngineer::engineerId).containsExactly("E2", "E1");
        assertThat(updated.getLast().participationDate()).isEqualTo("2026-11-20");
        assertThat(updated.getLast().participationEndDate()).isEqualTo("2026-12-05");

        var duplicate = new WorkOverlapContractEngineerSaveCommand(
                "C1", null, "E1", null, null, null, null, false, null, "actor"
        );
        var duplicateReplacement = new WorkOverlapContractEngineerSaveCommand(
                "C1", "E2", "E1", null, null, null, null, false, null, "actor"
        );
        assertThatThrownBy(() -> repository.create(duplicate))
                .isInstanceOfSatisfying(ApplicationException.class,
                        failure -> assertThat(failure.errorType()).isEqualTo(ApplicationErrorType.CONFLICT));
        assertThatThrownBy(() -> repository.update(duplicateReplacement))
                .isInstanceOfSatisfying(ApplicationException.class,
                        failure -> assertThat(failure.errorType()).isEqualTo(ApplicationErrorType.CONFLICT));
        assertThat(repository.findByContractNo("C1")).containsExactlyElementsOf(updated);

        repository.create(new WorkOverlapContractEngineerSaveCommand(
                "C2", null, "E1", null, null, null, null, false, null, "actor"
        ));
        assertThat(repository.findByContractNo("C2")).extracting(WorkOverlapContractEngineer::engineerId)
                .containsExactly("E1");
    }
}
