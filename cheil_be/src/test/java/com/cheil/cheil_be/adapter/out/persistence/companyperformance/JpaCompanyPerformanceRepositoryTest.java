package com.cheil.cheil_be.adapter.out.persistence.companyperformance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import com.cheil.cheil_be.adapter.in.web.companyperformance.CompanyPerformanceResponse;
import com.cheil.cheil_be.application.common.port.out.AuthenticatedAccountPort;
import com.cheil.cheil_be.application.companyperformance.port.in.CompanyPerformanceSearchCondition;
import com.cheil.cheil_be.application.companyperformance.port.out.CompanyPerformanceDocumentTargetRepository;
import com.cheil.cheil_be.domain.companyperformance.CompanyPerformance;
import com.querydsl.jpa.HQLTemplates;
import com.querydsl.jpa.impl.JPAQueryFactory;
import java.util.function.BiConsumer;
import org.hibernate.Session;
import org.hibernate.cfg.AvailableSettings;
import org.hibernate.cfg.Configuration;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

class JpaCompanyPerformanceRepositoryTest {

    @Test
    @EnabledIfEnvironmentVariable(named = "COMPANY_PERFORMANCE_TEST_JDBC_URL", matches = ".+")
    void ordersPerformancesByLatestContractEndDateAndReportsConstructionKindPresence() {
        withRepository((session, repository) -> {
            session.doWork(connection -> {
                try (var statement = connection.createStatement()) {
                    statement.executeUpdate("""
                            INSERT INTO company_performances (seq, job_name, contract_to_date)
                            VALUES (2, 'With kinds', '20261207'), (1, 'Without kinds', '20261207'),
                                   (5, 'Earlier end date', '20250101'), (4, 'Missing date', NULL), (3, 'Blank date', '')
                            """);
                    statement.executeUpdate("INSERT INTO company_performance_construction_kinds (seq) VALUES (2), (2)");
                }
            });

            var first = repository.findAll(null, PageRequest.of(0, 1)).map(CompanyPerformanceResponse::from);
            var second = repository.findAll(null, PageRequest.of(1, 1)).map(CompanyPerformanceResponse::from);

            assertThat(first.getTotalElements()).isEqualTo(5);
            assertThat(first.getContent()).singleElement().satisfies(row -> {
                assertThat(row.seq()).isEqualTo(2L);
                assertThat(row.hasConstructionKinds()).isTrue();
            });
            assertThat(second.getContent()).singleElement().satisfies(row -> {
                assertThat(row.seq()).isEqualTo(1L);
                assertThat(row.hasConstructionKinds()).isFalse();
            });
            assertThat(repository.findAll(null, Pageable.unpaged()).getContent())
                    .extracting(CompanyPerformance::seq).containsExactly(2L, 1L, 5L, 3L, 4L);
        });
    }

    @Test
    @EnabledIfEnvironmentVariable(named = "COMPANY_PERFORMANCE_TEST_JDBC_URL", matches = ".+")
    void searchesEachTextFieldAndCombinesPopulatedFilters() {
        withRepository((session, repository) -> {
            session.doWork(connection -> {
                try (var statement = connection.createStatement()) {
                    statement.executeUpdate("""
                            INSERT INTO company_performances (seq, job_name, order_client, summary, remark)
                            VALUES (1, 'River Survey', 'City Council', 'Flood study', 'Draft 50%'),
                                   (2, 'City Survey', 'Flood Agency', 'River survey', NULL),
                                   (3, 'River Survey Phase 2', 'City Council', 'Flood study', 'Draft 500')
                            """);
                }
            });

            assertSearch(repository, " riverSURVEY ", null, null, null, 3L, 1L);
            assertSearch(repository, null, " city ", null, null, 3L, 1L);
            assertSearch(repository, null, null, "flood", null, 3L, 1L);
            assertSearch(repository, null, null, null, "50%", 1L);
            assertSearch(repository, "river survey", "city", "flood", "50%", 1L);
            assertSearch(repository, "river survey", "agency", " ", null);
        });
    }

    private static void assertSearch(
            JpaCompanyPerformanceRepository repository, String jobName, String orderClient, String summary, String remark,
            Long... expectedSeqs
    ) {
        var condition = new CompanyPerformanceSearchCondition(
                null, jobName, orderClient, summary, remark, null, null, null, null, null, null, null);
        var result = repository.findAll(condition, PageRequest.of(0, 1));
        assertThat(result.getTotalElements()).isEqualTo(expectedSeqs.length);
        assertThat(repository.findAll(condition, Pageable.unpaged()).getContent())
                .extracting(CompanyPerformance::seq).containsExactly(expectedSeqs);
    }

    private static void withRepository(BiConsumer<Session, JpaCompanyPerformanceRepository> test) {
        // Use session-local fixtures against a migrated PostgreSQL database.
        var configuration = new Configuration()
                .addAnnotatedClass(CompanyPerformanceEntity.class)
                .setProperty(AvailableSettings.JAKARTA_JDBC_URL, System.getenv("COMPANY_PERFORMANCE_TEST_JDBC_URL"));
        try (var sessionFactory = configuration.buildSessionFactory(); var session = sessionFactory.openSession()) {
            var transaction = session.beginTransaction();
            try {
                session.doWork(connection -> {
                    try (var statement = connection.createStatement()) {
                        statement.execute("CREATE TEMP TABLE company_performances (LIKE cheileng.company_performances) ON COMMIT DROP");
                        statement.execute("CREATE TEMP TABLE company_performance_construction_kinds (seq bigint NOT NULL) ON COMMIT DROP");
                    }
                });
                var repository = new JpaCompanyPerformanceRepository(
                        mock(CompanyPerformanceJpaRepository.class), new JPAQueryFactory(HQLTemplates.DEFAULT, session),
                        mock(CompanyPerformanceDocumentTargetRepository.class), mock(AuthenticatedAccountPort.class));

                test.accept(session, repository);
            } finally {
                transaction.rollback();
            }
        }
    }
}
