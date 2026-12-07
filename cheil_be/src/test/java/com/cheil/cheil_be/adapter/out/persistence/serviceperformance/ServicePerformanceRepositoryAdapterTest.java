package com.cheil.cheil_be.adapter.out.persistence.serviceperformance;

import static org.assertj.core.api.Assertions.assertThat;

import com.cheil.cheil_be.application.serviceperformance.model.ServicePerformanceUpload;
import com.cheil.cheil_be.domain.serviceperformance.ServicePerformanceWorkType;
import java.sql.DriverManager;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;

class ServicePerformanceRepositoryAdapterTest {

    @Test
    @EnabledIfEnvironmentVariable(named = "SERVICE_PERFORMANCE_TEST_JDBC_URL", matches = ".+")
    void resolvesTheLatestUploadersNameWithoutDroppingUploadsWithUnknownAccounts() throws Exception {
        try (var connection = DriverManager.getConnection(System.getenv("SERVICE_PERFORMANCE_TEST_JDBC_URL"))) {
            try (var statement = connection.createStatement()) {
                statement.execute("""
                        CREATE TEMP TABLE service_performances (
                            id bigint PRIMARY KEY, work_type varchar, construction_no varchar,
                            created_at timestamp, created_id varchar
                        )
                        """);
                statement.execute("CREATE TEMP TABLE auth_users (employee_no varchar PRIMARY KEY, user_name varchar NOT NULL)");
                statement.executeUpdate("INSERT INTO auth_users VALUES ('E001', '홍길동'), ('E002', '김철수')");
                statement.executeUpdate("""
                        INSERT INTO service_performances VALUES
                            (1, 'DESIGN', 'D01', TIMESTAMP '2026-12-06 09:00:00', 'E002'),
                            (2, 'DESIGN', 'D02', TIMESTAMP '2026-12-07 09:00:00', 'E001'),
                            (3, 'SUPERVISION', 'S01', TIMESTAMP '2026-12-07 09:00:00', 'E003')
                        """);
            }
            var repository = new ServicePerformanceRepositoryAdapter(JdbcClient.create(new SingleConnectionDataSource(connection, true)));

            var uploads = repository.findLatestUploads();

            assertThat(uploads).filteredOn(upload -> upload.workType() == ServicePerformanceWorkType.DESIGN)
                    .singleElement().satisfies(upload -> {
                        assertThat(upload.uploadedBy()).isEqualTo("E001");
                        assertThat(upload.uploadedByName()).isEqualTo("홍길동");
                    });
            assertThat(uploads).filteredOn(upload -> upload.workType() == ServicePerformanceWorkType.SUPERVISION)
                    .singleElement().satisfies(upload -> {
                        assertThat(upload.uploadedBy()).isEqualTo("E003");
                        assertThat(upload.uploadedByName()).isNull();
                    });
            assertThat(uploads).extracting(ServicePerformanceUpload::workType)
                    .containsExactlyInAnyOrder(ServicePerformanceWorkType.DESIGN, ServicePerformanceWorkType.SUPERVISION);
        }
    }
}
