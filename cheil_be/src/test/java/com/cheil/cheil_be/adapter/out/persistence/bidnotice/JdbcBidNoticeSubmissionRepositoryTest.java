package com.cheil.cheil_be.adapter.out.persistence.bidnotice;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import com.cheil.cheil_be.application.bidnotice.model.BidNoticeClientSubmissionCount;
import com.cheil.cheil_be.application.bidnotice.model.BidNoticeClientSubmissionQuery;
import com.cheil.cheil_be.application.bidnotice.model.BidNoticeSubmissionDetail;
import com.cheil.cheil_be.application.bidnotice.model.BidNoticeSubmissionDetailQuery;
import java.math.BigDecimal;
import java.sql.DriverManager;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;

@EnabledIfEnvironmentVariable(named = "BID_NOTICE_SUBMISSION_TEST_JDBC_URL", matches = ".+")
class JdbcBidNoticeSubmissionRepositoryTest {
    @Test
    void includesEnabledClientsInConfiguredOrderAndUsesTheSameScopeForDetails() throws Exception {
        try (var connection = DriverManager.getConnection(System.getenv("BID_NOTICE_SUBMISSION_TEST_JDBC_URL"))) {
            try (var statement = connection.createStatement()) {
                statement.execute("""
                        CREATE TEMP TABLE submission_stat_clients (
                            code text PRIMARY KEY, client_name text, sort_order integer, enabled boolean
                        );
                        CREATE TEMP TABLE clients (client_code text PRIMARY KEY, order_name text, addr1 text);
                        CREATE TEMP TABLE bid_notices (
                            bid_seq bigint PRIMARY KEY, department_code text, pq_submit_date text, participate_yn text,
                            design_amt numeric, submission_stat_client_code text, order_client text, order_method text,
                            project_name text, g2b_bid_ntce_no text, bid_sucess_yn text, business_type text,
                            announce_date text, bid_closing_date text, bid_submission_date text, bid_date text,
                            super_decide_empno text
                        );
                        INSERT INTO submission_stat_clients VALUES
                            ('Z', 'Zulu', 1, true), ('A', 'Alpha', 2, true), ('X', 'Excluded', 0, false);
                        INSERT INTO clients VALUES ('PROC', 'Exact procurement client', '서울특별시 중구'),
                                                   ('OTHER', 'Other procurement client', '경기도 성남시');
                        INSERT INTO bid_notices (bid_seq, department_code, pq_submit_date, participate_yn,
                                                 design_amt, submission_stat_client_code, order_client, order_method)
                        VALUES (1, 'D1', '20261001', 'Y', 125, 'A', 'PROC', 'FAK'),
                               (2, 'D2', '20261001', 'Y', 250, 'A', 'PROC', 'FAK'),
                               (3, 'D1', '20261001', 'Y', 500, 'X', 'PROC', 'FAK'),
                               (4, 'D1', '20261001', 'Y', 500, NULL, 'PROC', 'FAK'),
                               (5, 'D1', '20261001', 'N', 500, 'Z', 'PROC', 'FAK'),
                               (6, 'D1', '20261001', 'Y', 500, 'Z', 'PROC', 'FAD'),
                               (7, 'D1', '20251001', 'Y', 500, 'Z', 'PROC', 'FAK'),
                               (8, 'D1', '20261002', 'Y', 75, 'Alpha', 'OTHER', 'FAK'),
                               (9, 'D1', '20261002', 'Y', 500, 'Excluded', 'OTHER', 'FAK');
                        """);
            }
            var repository = new JdbcBidNoticeSubmissionRepository(
                    JdbcClient.create(new SingleConnectionDataSource(connection, true)));
            var departments = List.of("D1");
            var regions = List.of("서울", "경기");
            var methods = List.of("FAK");

            var rows = repository.countByClient(new BidNoticeClientSubmissionQuery(2026, departments, regions, methods, List.of()));
            assertThat(rows).extracting(BidNoticeClientSubmissionCount::clientCode,
                            BidNoticeClientSubmissionCount::departmentCode, BidNoticeClientSubmissionCount::count,
                            BidNoticeClientSubmissionCount::amount)
                    .containsExactly(tuple(null, "D1", 2L, new BigDecimal("200")),
                            tuple(null, null, 2L, new BigDecimal("200")), tuple("Z", null, 0L, BigDecimal.ZERO),
                            tuple("A", "D1", 2L, new BigDecimal("200")), tuple("A", null, 2L, new BigDecimal("200")));
            assertThat(rows.getLast().clientName()).isEqualTo("Alpha");
            assertThat(repository.countByClient(new BidNoticeClientSubmissionQuery(
                    2026, departments, List.of("서울"), methods, List.of()))
                    .getLast().count()).isEqualTo(1);

            var emptyRows = repository.countByClient(new BidNoticeClientSubmissionQuery(2024, departments, regions, methods, List.of()));
            assertThat(emptyRows).extracting(BidNoticeClientSubmissionCount::clientCode, BidNoticeClientSubmissionCount::count)
                    .containsExactly(tuple(null, 0L), tuple("Z", 0L), tuple("A", 0L));

            var selectedCodes = List.of("X", "Z");
            var filteredRows = repository.countByClient(new BidNoticeClientSubmissionQuery(
                    2026, departments, List.of(), methods, selectedCodes));
            assertThat(filteredRows).extracting(BidNoticeClientSubmissionCount::clientCode, BidNoticeClientSubmissionCount::count)
                    .containsExactly(tuple(null, 0L), tuple("Z", 0L));

            var client = new BidNoticeSubmissionDetailQuery.ClientScope("A", false, regions, departments, methods, List.of());
            var allClients = new BidNoticeSubmissionDetailQuery.ClientScope(null, true, regions, departments, methods, List.of("A"));
            for (var scope : List.of(client, allClients)) {
                var details = repository.findDetails(new BidNoticeSubmissionDetailQuery(2026, 2026, 1, 12, "D1", false, scope),
                        PageRequest.of(0, 25));
                assertThat(details.getTotalElements()).isEqualTo(2);
                assertThat(details.getContent()).extracting(BidNoticeSubmissionDetail::bidSeq).containsExactly(8L, 1L);
            }
            var selectedClients = new BidNoticeSubmissionDetailQuery.ClientScope(
                    null, true, List.of(), departments, methods, selectedCodes);
            assertThat(repository.findDetails(new BidNoticeSubmissionDetailQuery(
                    2026, 2026, 1, 12, "D1", false, selectedClients), PageRequest.of(0, 25)).getTotalElements()).isZero();

            try (var statement = connection.createStatement()) {
                statement.executeUpdate("""
                        INSERT INTO bid_notices (bid_seq, pq_submit_date, participate_yn, order_method)
                        VALUES (10, '202612312359', 'Y', 'FAB'), (11, '202701010000', 'Y', 'FAB')
                        """);
            }
            var export = new BidNoticeClientSubmissionQuery(2026, List.of(), List.of(), List.of(), List.of());
            var exportedRows = repository.findClientExportRows(export, PageRequest.of(0, 25));
            assertThat(exportedRows.getTotalElements()).isEqualTo(8);
            assertThat(exportedRows.getContent())
                    .extracting(BidNoticeSubmissionDetail::bidSeq, BidNoticeSubmissionDetail::submissionStatClientName)
                    .containsExactly(tuple(10L, null), tuple(9L, "Excluded"), tuple(8L, "Alpha"),
                            tuple(6L, "Zulu"), tuple(4L, null), tuple(3L, "Excluded"), tuple(2L, "Alpha"), tuple(1L, "Alpha"));
            var filteredExport = new BidNoticeClientSubmissionQuery(2026, departments, List.of(), methods, List.of("A"));
            assertThat(repository.findClientExportRows(filteredExport, PageRequest.of(0, 25)).getContent())
                    .extracting(BidNoticeSubmissionDetail::bidSeq).containsExactly(8L, 1L);
        }
    }
}
