package com.cheil.cheil_be.adapter.out.persistence.bidnotice;

import static org.assertj.core.api.Assertions.assertThat;

import com.cheil.cheil_be.application.bidnotice.model.SubmissionStatClient;
import com.cheil.cheil_be.application.bidnotice.model.SubmissionStatClientSearch;
import com.cheil.cheil_be.application.bidnotice.service.SubmissionStatClientService;
import java.sql.DriverManager;
import java.time.Clock;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;

class JdbcSubmissionStatClientRepositoryTest {

    @Test
    @EnabledIfEnvironmentVariable(named = "SUBMISSION_STAT_CLIENT_TEST_JDBC_URL", matches = ".+")
    void appliesSearchToThePageAndCountBeforePaging() throws Exception {
        try (var connection = DriverManager.getConnection(System.getenv("SUBMISSION_STAT_CLIENT_TEST_JDBC_URL"))) {
            try (var statement = connection.createStatement()) {
                statement.execute("CREATE TEMP TABLE submission_stat_clients (LIKE cheileng.submission_stat_clients INCLUDING DEFAULTS)");
                statement.executeUpdate("""
                        INSERT INTO submission_stat_clients (code, client_name, sort_order, enabled)
                        VALUES ('BR-001', '도로공사', 10, true), ('BR-002', 'West Bridge', 20, true),
                               ('BR-003', 'East Bridge', 30, false), ('OTHER', 'Metro %', 40, true)
                        """);
            }
            var jdbc = JdbcClient.create(new SingleConnectionDataSource(connection, true));
            var service = new SubmissionStatClientService(new JdbcSubmissionStatClientRepository(jdbc), () -> "test", Clock.systemUTC());

            var page = service.findAll(new SubmissionStatClientSearch(" br ", true), PageRequest.of(1, 1));
            assertThat(page.getTotalElements()).isEqualTo(2);
            assertThat(page.getContent()).extracting(SubmissionStatClient::code).containsExactly("BR-002");
            assertThat(service.findAll(new SubmissionStatClientSearch("BRIDGE", false), PageRequest.of(0, 5)).getContent())
                    .extracting(SubmissionStatClient::code).containsExactly("BR-003");
            assertThat(service.findAll(new SubmissionStatClientSearch("%", null), PageRequest.of(0, 5)).getContent())
                    .extracting(SubmissionStatClient::code).containsExactly("OTHER");
            assertThat(service.findAll(new SubmissionStatClientSearch(" ", null), PageRequest.of(0, 5)).getTotalElements()).isEqualTo(4);
            assertThat(service.findOptions()).hasSize(4);
        }
    }
}
