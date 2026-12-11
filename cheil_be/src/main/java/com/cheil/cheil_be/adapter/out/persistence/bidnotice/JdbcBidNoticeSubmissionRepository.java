package com.cheil.cheil_be.adapter.out.persistence.bidnotice;

import com.cheil.cheil_be.application.bidnotice.model.BidNoticeClientSubmissionCount;
import com.cheil.cheil_be.application.bidnotice.model.BidNoticeClientSubmissionQuery;
import com.cheil.cheil_be.application.bidnotice.model.BidNoticeSubmissionCount;
import com.cheil.cheil_be.application.bidnotice.model.BidNoticeSubmissionDetail;
import com.cheil.cheil_be.application.bidnotice.model.BidNoticeSubmissionDetailQuery;
import com.cheil.cheil_be.application.bidnotice.port.out.BidNoticeSubmissionRepository;
import java.util.List;
import java.util.function.Function;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.SqlArrayValue;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class JdbcBidNoticeSubmissionRepository implements BidNoticeSubmissionRepository {
    private static final String SUBMISSIONS = """
                WITH submissions AS (
                    SELECT bid_seq,
                           NULLIF(BTRIM(department_code), '') AS department_code,
                           SUBSTRING(pq_submit_date, 1, 8) AS submission_date,
                           CAST(SUBSTRING(pq_submit_date, 1, 4) AS INTEGER) AS submission_year,
                           SUBSTRING(pq_submit_date, 5, 2) AS submission_month
                      FROM bid_notices
                     WHERE pq_submit_date >= :startsAt
                       AND pq_submit_date <= :endsAt
                       AND participate_yn = 'Y'
                       AND SUBSTRING(pq_submit_date, 1, 8) ~ '^[0-9]{8}$'
                       AND SUBSTRING(pq_submit_date, 5, 2) BETWEEN :fromMonth AND :throughMonth
                       AND pg_input_is_valid(
                           CONCAT(SUBSTRING(pq_submit_date, 1, 4), '-', SUBSTRING(pq_submit_date, 5, 2),
                                  '-', SUBSTRING(pq_submit_date, 7, 2)), 'date'
                       )
                )
                """;
    private static final String DEPARTMENT_FILTER = """
                FROM submissions
                WHERE :allDepartments OR department_code IS NOT DISTINCT FROM CAST(:departmentCode AS text)
                """;

    private static final String CLIENT_SUBMISSIONS = """
                , legacy_client_names AS (
                    SELECT client_name, MIN(code) AS code
                    FROM submission_stat_clients
                    GROUP BY client_name
                    HAVING COUNT(*) = 1
                ), client_submissions AS (
                    SELECT s.bid_seq, s.submission_date, s.department_code, b.design_amt,
                           COALESCE(stat.code, legacy.code) AS submission_stat_client_code,
                           NULLIF(BTRIM(b.order_method), '') AS order_method,
                           regexp_replace((regexp_split_to_array(BTRIM(c.addr1), '[[:space:]]+'))[1],
                                          '(특별자치도|특별자치시|특별시|광역시|도|시)$', '') AS address_region
                    FROM submissions s
                    JOIN bid_notices b ON b.bid_seq = s.bid_seq
                    LEFT JOIN clients c ON c.client_code = NULLIF(BTRIM(b.order_client), '')
                    LEFT JOIN submission_stat_clients stat ON stat.code = b.submission_stat_client_code
                    LEFT JOIN legacy_client_names legacy ON stat.code IS NULL
                        AND legacy.client_name = b.submission_stat_client_code
                ), regional_submissions AS (
                    SELECT *, CASE address_region
                        WHEN '충청북' THEN '충북'
                        WHEN '충청남' THEN '충남'
                        WHEN '전라북' THEN '전북'
                        WHEN '전라남' THEN '전남'
                        WHEN '경상북' THEN '경북'
                        WHEN '경상남' THEN '경남'
                        ELSE CASE WHEN address_region IN (
                            '서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기',
                            '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'
                        ) THEN address_region ELSE '미지정' END
                    END AS region
                    FROM client_submissions
                ), filters AS (
                    SELECT CAST(:departmentCodes AS text[]) AS departments, CAST(:regions AS text[]) AS regions,
                           CAST(:orderMethods AS text[]) AS methods, CAST(:clientCodes AS text[]) AS client_codes
                )
                """;
    private static final String CLIENT_JOIN = """
                FROM submission_stat_clients client CROSS JOIN filters
                LEFT JOIN regional_submissions submission ON submission.submission_stat_client_code = client.code
                  AND (cardinality(filters.departments) = 0 OR department_code = ANY(filters.departments))
                  AND (cardinality(filters.regions) = 0 OR region = ANY(filters.regions))
                  AND (cardinality(filters.methods) = 0 OR order_method = ANY(filters.methods))
                WHERE client.enabled
                  AND (cardinality(filters.client_codes) = 0 OR client.code = ANY(filters.client_codes))
                """;
    private static final String CLIENT_EXPORT_FILTER = """
                FROM regional_submissions CROSS JOIN filters
                WHERE (cardinality(filters.departments) = 0 OR department_code = ANY(filters.departments))
                  AND (cardinality(filters.regions) = 0 OR region = ANY(filters.regions))
                  AND (cardinality(filters.methods) = 0 OR order_method = ANY(filters.methods))
                  AND (cardinality(filters.client_codes) = 0 OR submission_stat_client_code = ANY(filters.client_codes))
                """;

    private final JdbcClient jdbcClient;

    @Override
    public List<BidNoticeClientSubmissionCount> countByClient(BidNoticeClientSubmissionQuery query) {
        return withClientFilters(withPeriod(SUBMISSIONS + CLIENT_SUBMISSIONS + """
                SELECT client.code AS client_code, client.client_name, department_code,
                       COUNT(bid_seq) AS submission_count,
                       COALESCE(SUM(design_amt), 0) AS submission_amount, GROUPING(department_code) = 1 AS is_total,
                       GROUPING(client.code) = 1 AS all_clients
                """ + CLIENT_JOIN + """
                GROUP BY GROUPING SETS (
                    (client.sort_order, client.code, client.client_name, department_code),
                    (client.sort_order, client.code, client.client_name),
                    (department_code), ()
                )
                HAVING COUNT(bid_seq) > 0 OR (GROUPING(department_code) = 1 AND COUNT(client.code) > 0)
                ORDER BY all_clients DESC, client.sort_order, client.code, department_code NULLS LAST
                """, query.year(), query.year(), 1, 12), query.departmentCodes(), query.regions(), query.orderMethods(),
                query.clientCodes())
                .query((rs, rowNum) -> new BidNoticeClientSubmissionCount(
                        rs.getString("client_code"), rs.getString("client_name"),
                        rs.getString("department_code"), rs.getLong("submission_count"),
                        rs.getBigDecimal("submission_amount"), rs.getBoolean("is_total"), rs.getBoolean("all_clients")))
                .list();
    }

    @Override
    public List<BidNoticeSubmissionCount> countByDepartmentAndYear(int firstYear, int lastYear, int throughMonth) {
        return withPeriod(SUBMISSIONS + """
                SELECT department_code, submission_year, COUNT(*) AS submission_count,
                       COUNT(*) FILTER (WHERE submission_month = :throughMonth) AS monthly_count,
                       GROUPING(department_code) = 1 AS is_total
                  FROM submissions
                 GROUP BY submission_year, ROLLUP(department_code)
                 ORDER BY is_total, department_code NULLS LAST, submission_year
                """, firstYear, lastYear, 1, throughMonth)
                .query((rs, rowNum) -> new BidNoticeSubmissionCount(
                        rs.getString("department_code"), rs.getInt("submission_year"),
                        rs.getLong("submission_count"), rs.getLong("monthly_count"), rs.getBoolean("is_total")))
                .list();
    }

    @Override
    public Page<BidNoticeSubmissionDetail> findDetails(BidNoticeSubmissionDetailQuery query, Pageable pageable) {
        String source = query.client() == null ? SUBMISSIONS : SUBMISSIONS + CLIENT_SUBMISSIONS;
        String filters = query.client() == null ? DEPARTMENT_FILTER : CLIENT_JOIN + """
                AND bid_seq IS NOT NULL
                AND (:allClients OR client.code = :clientCode)
                AND (:allDepartments OR department_code IS NOT DISTINCT FROM CAST(:departmentCode AS text))
                """;
        return findRows(source, filters, pageable, sql -> withDetailFilters(sql, query));
    }

    @Override
    public Page<BidNoticeSubmissionDetail> findClientExportRows(BidNoticeClientSubmissionQuery query, Pageable pageable) {
        return findRows(SUBMISSIONS + CLIENT_SUBMISSIONS, CLIENT_EXPORT_FILTER, pageable,
                sql -> withClientFilters(withPeriod(sql, query.year(), query.year(), 1, 12),
                        query.departmentCodes(), query.regions(), query.orderMethods(), query.clientCodes()));
    }

    private Page<BidNoticeSubmissionDetail> findRows(
            String source, String filters, Pageable pageable, Function<String, JdbcClient.StatementSpec> withFilters
    ) {
        var content = withFilters.apply(source + """
                , detail_page AS (
                    SELECT bid_seq, department_code, submission_date
                """ + filters + """
                    ORDER BY submission_date DESC, bid_seq DESC
                    LIMIT :limit OFFSET :offset
                )
                SELECT page.bid_seq, b.project_name, page.department_code, page.submission_date, b.g2b_bid_ntce_no,
                       b.participate_yn, b.bid_sucess_yn, b.business_type, b.order_client,
                       client.order_name AS order_client_name, b.announce_date, b.bid_closing_date,
                       b.bid_submission_date, b.bid_date, b.design_amt, b.super_decide_empno, b.order_method,
                       COALESCE(stat.client_name, NULLIF(BTRIM(b.submission_stat_client_code), '')) AS submission_stat_client_name
                FROM detail_page page
                JOIN bid_notices b ON b.bid_seq = page.bid_seq
                LEFT JOIN clients client ON client.client_code = NULLIF(BTRIM(b.order_client), '')
                LEFT JOIN submission_stat_clients stat ON stat.code = b.submission_stat_client_code
                ORDER BY page.submission_date DESC, page.bid_seq DESC
                """)
                .param("limit", pageable.getPageSize())
                .param("offset", pageable.getOffset())
                .query((rs, rowNum) -> new BidNoticeSubmissionDetail(
                        rs.getLong("bid_seq"), rs.getString("project_name"), rs.getString("department_code"),
                        rs.getString("submission_date"), rs.getString("g2b_bid_ntce_no"), rs.getString("participate_yn"),
                        rs.getString("bid_sucess_yn"), rs.getString("business_type"), rs.getString("order_client"),
                        rs.getString("order_client_name"), rs.getString("announce_date"), rs.getString("bid_closing_date"),
                        rs.getString("bid_submission_date"), rs.getString("bid_date"), rs.getBigDecimal("design_amt"),
                        rs.getString("super_decide_empno"), rs.getString("submission_stat_client_name"),
                        rs.getString("order_method")))
                .list();
        long total = withFilters.apply(source + "SELECT COUNT(*) " + filters)
                .query(Long.class).single();
        return new PageImpl<>(content, pageable, total);
    }

    private JdbcClient.StatementSpec withDetailFilters(String sql, BidNoticeSubmissionDetailQuery query) {
        var statement = withPeriod(sql, query.firstYear(), query.lastYear(), query.fromMonth(), query.throughMonth())
                .param("allDepartments", query.allDepartments())
                .param("departmentCode", query.departmentCode());
        var client = query.client();
        return client == null ? statement : withClientFilters(
                statement.param("clientCode", client.code()).param("allClients", client.allClients()),
                client.departmentCodes(), client.regions(), client.orderMethods(), client.clientCodes());
    }

    private JdbcClient.StatementSpec withClientFilters(
            JdbcClient.StatementSpec statement, List<String> departments, List<String> regions, List<String> methods,
            List<String> clientCodes
    ) {
        return statement
                .param("departmentCodes", new SqlArrayValue("text", departments.toArray()))
                .param("regions", new SqlArrayValue("text", regions.toArray()))
                .param("orderMethods", new SqlArrayValue("text", methods.toArray()))
                .param("clientCodes", new SqlArrayValue("text", clientCodes.toArray()));
    }

    private JdbcClient.StatementSpec withPeriod(String sql, int firstYear, int lastYear, int fromMonth, int throughMonth) {
        return jdbcClient.sql(sql)
                .param("startsAt", "%04d0101".formatted(firstYear))
                .param("endsAt", "%04d12319999".formatted(lastYear))
                .param("fromMonth", "%02d".formatted(fromMonth))
                .param("throughMonth", "%02d".formatted(throughMonth));
    }
}
