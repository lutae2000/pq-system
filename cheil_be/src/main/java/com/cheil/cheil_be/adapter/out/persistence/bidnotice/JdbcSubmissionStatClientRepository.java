package com.cheil.cheil_be.adapter.out.persistence.bidnotice;

import com.cheil.cheil_be.application.bidnotice.model.SubmissionStatClient;
import com.cheil.cheil_be.application.bidnotice.model.SubmissionStatClientSearch;
import com.cheil.cheil_be.application.bidnotice.port.out.SubmissionStatClientRepository;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class JdbcSubmissionStatClientRepository implements SubmissionStatClientRepository {
    private static final String SELECT = """
            SELECT code, client_name, sort_order, enabled, created_at, created_id, last_changed_at, last_changed_id
            FROM submission_stat_clients
            """;
    private static final String ORDER_BY = " ORDER BY sort_order, code ";

    private static final RowMapper<SubmissionStatClient> ROW_MAPPER = (rs, rowNum) -> new SubmissionStatClient(
            rs.getString("code"), rs.getString("client_name"), rs.getInt("sort_order"), rs.getBoolean("enabled"),
            rs.getTimestamp("created_at").toInstant(), rs.getString("created_id"),
            rs.getTimestamp("last_changed_at").toInstant(), rs.getString("last_changed_id"));

    private final JdbcClient jdbcClient;

    @Override
    public Page<SubmissionStatClient> findAll(SubmissionStatClientSearch search, Pageable pageable) {
        String where = """
                WHERE (strpos(lower(code), lower(:keyword)) > 0 OR strpos(lower(client_name), lower(:keyword)) > 0)
                  AND enabled = COALESCE(:enabled, enabled)
                """;
        String keyword = search.keyword() == null ? "" : search.keyword();
        var clients = jdbcClient.sql(SELECT + where + ORDER_BY + "LIMIT :limit OFFSET :offset")
                .param("keyword", keyword)
                .param("enabled", search.enabled())
                .param("limit", pageable.getPageSize())
                .param("offset", pageable.getOffset())
                .query(ROW_MAPPER)
                .list();
        long count = jdbcClient.sql("SELECT COUNT(*) FROM submission_stat_clients " + where)
                .param("keyword", keyword)
                .param("enabled", search.enabled())
                .query(Long.class)
                .single();
        return new PageImpl<>(clients, pageable, count);
    }

    @Override
    public List<SubmissionStatClient> findOptions() {
        return jdbcClient.sql(SELECT + ORDER_BY).query(ROW_MAPPER).list();
    }

    @Override
    public boolean insert(SubmissionStatClient client) {
        return bind("""
                INSERT INTO submission_stat_clients (code, client_name, sort_order, enabled, created_id, last_changed_id)
                VALUES (:code, :clientName, :sortOrder, :enabled, :actor, :actor)
                ON CONFLICT (code) DO NOTHING
                """, client).update() == 1;
    }

    @Override
    public boolean update(SubmissionStatClient client) {
        return bind("""
                UPDATE submission_stat_clients
                SET client_name = :clientName, sort_order = :sortOrder, enabled = :enabled,
                    last_changed_at = CURRENT_TIMESTAMP, last_changed_id = :actor
                WHERE code = :code
                """, client).update() == 1;
    }

    @Override
    public boolean reserveEnabledCode(String code) {
        return jdbcClient.sql("""
                SELECT code FROM submission_stat_clients WHERE code = :code AND enabled FOR SHARE
                """)
                .param("code", code)
                .query(String.class)
                .optional()
                .isPresent();
    }

    private JdbcClient.StatementSpec bind(String sql, SubmissionStatClient client) {
        return jdbcClient.sql(sql)
                .param("code", client.code())
                .param("clientName", client.clientName())
                .param("sortOrder", client.sortOrder())
                .param("enabled", client.enabled())
                .param("actor", client.lastChangedId());
    }
}
