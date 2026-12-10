package com.cheil.cheil_be.adapter.out.persistence.workoverlap.contract;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.DriverManager;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;

class JdbcWorkOverlapRemainingDaysRepositoryTest {

    @Test
    @EnabledIfEnvironmentVariable(named = "WORK_OVERLAP_REMAINING_DAYS_TEST_JDBC_URL", matches = ".+")
    void usesTheServiceEndWheneverTheLatestHistoryHasARestartDate() throws Exception {
        try (var connection = DriverManager.getConnection(System.getenv("WORK_OVERLAP_REMAINING_DAYS_TEST_JDBC_URL"));
             var statement = connection.createStatement()) {
            statement.execute("""
                    CREATE TEMP TABLE work_overlap_contracts (
                        contract_no text, construction_complete_date text, management_service_complete_date text
                    )
                    """);
            statement.execute("""
                    CREATE TEMP TABLE work_overlap_contract_period_histories (
                        id bigint, contract_no text, row_no integer,
                        stop_start_date text, stop_end_date text, restart_date text
                    )
                    """);
            statement.executeUpdate("""
                    INSERT INTO work_overlap_contracts VALUES
                        ('past', '20261220', '20261231'), ('today', '20261220', '20261231'),
                        ('future', '20261220', '20261231'), ('stopped', '20261220', '20261231'),
                        ('none', '20261220', '20261231')
                    """);
            statement.executeUpdate("""
                    INSERT INTO work_overlap_contract_period_histories VALUES
                        (1, 'past', 1, '20261201', '20261204', '20261205'),
                        (2, 'today', 1, '20261201', '20261209', '20261210'),
                        (3, 'future', 1, '20261201', '20261210', '20261211'),
                        (4, 'stopped', 1, '20261201', '20261204', '20261205'),
                        (5, 'stopped', 2, '20261206', '20261208', NULL)
                    """);

            var repository = new JdbcWorkOverlapRemainingDaysRepository(
                    JdbcClient.create(new SingleConnectionDataSource(connection, true)));
            String referenceDate = "20261210";

            assertThat(repository.findByContractNos(
                    List.of("past", "today", "future", "stopped", "none"), referenceDate))
                    .containsExactlyInAnyOrderEntriesOf(
                            Map.of("past", 11, "today", 11, "future", 11, "stopped", 24, "none", 22));
            assertThat(repository.calculate("past", "20261210", "20261231", referenceDate)).isEqualTo(1);
            assertThat(repository.calculate("past", null, "20261231", referenceDate)).isNull();
        }
    }
}
