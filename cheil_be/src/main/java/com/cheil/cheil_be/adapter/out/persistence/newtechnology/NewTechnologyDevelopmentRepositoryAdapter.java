package com.cheil.cheil_be.adapter.out.persistence.newtechnology;

import com.cheil.cheil_be.application.newtechnology.model.NewTechnologyDevelopment;
import com.cheil.cheil_be.application.newtechnology.model.NewTechnologyDevelopmentCommand;
import com.cheil.cheil_be.application.newtechnology.model.NewTechnologyDevelopmentSearch;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import com.cheil.cheil_be.application.newtechnology.port.out.NewTechnologyDevelopmentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Repository
@RequiredArgsConstructor
public class NewTechnologyDevelopmentRepositoryAdapter implements NewTechnologyDevelopmentRepository {
    private static final String COLUMNS = "id, sequence_label, title, technology_type, work_category, applicant_count, use_yn, application_date, "
            + "target_field, application_no, registration_no, valid_until, calculated_score, summary, remark, "
            + "created_at, created_id, last_changed_at, last_changed_id";

    private final JdbcClient jdbcClient;

    @Override
    public Page<NewTechnologyDevelopment> findAll(
            NewTechnologyDevelopmentSearch search, Pageable pageable) {
        StringBuilder where = new StringBuilder("WHERE 1 = 1\n");
        Map<String, Object> params = new LinkedHashMap<>();

        if (text(search.keyword())) {
            where.append("AND (LOWER(title) LIKE :keyword "
                    + "OR LOWER(COALESCE(application_no, '')) LIKE :keyword "
                    + "OR LOWER(COALESCE(registration_no, '')) LIKE :keyword "
                    + "OR LOWER(COALESCE(summary, '')) LIKE :keyword "
                    + "OR LOWER(COALESCE(remark, '')) LIKE :keyword)\n");
            params.put("keyword", "%" + search.keyword().trim().toLowerCase() + "%");
        }
        if (text(search.technologyType())) {
            where.append("AND technology_type = :technologyType\n");
            params.put("technologyType", search.technologyType().trim());
        }
        if (text(search.workCategory())) {
            where.append("AND work_category = :workCategory\n");
            params.put("workCategory", search.workCategory().trim());
        }
        if (text(search.targetField())) {
            where.append("AND LOWER(COALESCE(target_field, '')) LIKE :targetField\n");
            params.put("targetField", "%" + search.targetField().trim().toLowerCase() + "%");
        }
        if (text(search.applicationDateFrom())) {
            where.append("AND application_date >= :applicationDateFrom\n");
            params.put("applicationDateFrom", search.applicationDateFrom());
        }
        if (text(search.applicationDateTo())) {
            where.append("AND application_date <= :applicationDateTo\n");
            params.put("applicationDateTo", search.applicationDateTo());
        }

        where.append("AND use_yn = :useYn\n");
        params.put("useYn", search.useYn() == null || search.useYn());
        if (Boolean.TRUE.equals(search.validOnly())) {
            where.append("AND valid_until >= :validUntilDate\n");
        } else {
            where.append("AND (NULLIF(BTRIM(valid_until), '') IS NULL OR valid_until >= :validUntilDate)\n");
        }
        params.put("validUntilDate", search.scoreReferenceDate());

        Map<String, Object> listParams = new LinkedHashMap<>(params);
        listParams.put("limit", pageable.getPageSize());
        listParams.put("offset", pageable.getOffset());

        String sql = "SELECT " + COLUMNS
                + " FROM new_technology_developments "
                + where
                + " ORDER BY CASE WHEN technology_type = '신기술' THEN 0 WHEN technology_type = '특허' THEN 1 ELSE 2 END, id ASC LIMIT :limit OFFSET :offset";

        List<NewTechnologyDevelopment> content = bind(jdbcClient.sql(sql), listParams)
                .query((rs, rowNum) -> map(rs))
                .list();
        Long total = bind(
                jdbcClient.sql("SELECT COUNT(*) FROM new_technology_developments " + where),
                params
        ).query(Long.class).single();

        return new PageImpl<>(content, pageable, total == null ? 0 : total);
    }

    @Override
    public java.util.Optional<NewTechnologyDevelopment> findById(Long id) {
        return jdbcClient.sql("SELECT " + COLUMNS + " FROM new_technology_developments WHERE id = :id")
                .param("id", id)
                .query((rs, rowNum) -> map(rs))
                .optional();
    }

    @Override
    public Long create(NewTechnologyDevelopmentCommand request, String actor) {
        String sql = """
                INSERT INTO new_technology_developments (
                    sequence_label, title, technology_type, work_category, applicant_count, use_yn, application_date,
                    target_field, application_no, registration_no, valid_until,
                    calculated_score, summary, remark, created_id, last_changed_id
                ) VALUES (
                    :sequenceLabel, :title, :technologyType, :workCategory, :applicantCount, :useYn, :applicationDate,
                    :targetField, :applicationNo, :registrationNo, :validUntil,
                    :calculatedScore, :summary, :remark, :actor, :actor
                )
                RETURNING id
                """;

        return jdbcClient.sql(sql)
                .param("sequenceLabel", sequenceLabel(request.sequenceLabel()))
                .param("title", request.title())
                .param("technologyType", request.technologyType())
                .param("workCategory", request.workCategory())
                .param("applicantCount", request.applicantCount())
                .param("useYn", request.useYn() == null || request.useYn())
                .param("applicationDate", request.applicationDate())
                .param("targetField", request.targetField())
                .param("applicationNo", request.applicationNo())
                .param("registrationNo", request.registrationNo())
                .param("validUntil", request.validUntil())
                .param("calculatedScore", request.calculatedScore())
                .param("summary", request.summary())
                .param("remark", request.remark())
                .param("actor", actor)
                .query(Long.class)
                .single();
    }

    @Override
    public int update(Long id, NewTechnologyDevelopmentCommand request, String actor) {
        String sql = """
                UPDATE new_technology_developments
                SET sequence_label = :sequenceLabel,
                    title = :title,
                    technology_type = :technologyType,
                    work_category = :workCategory,
                    applicant_count = :applicantCount,
                    use_yn = :useYn,
                    application_date = :applicationDate,
                    target_field = :targetField,
                    application_no = :applicationNo,
                    registration_no = :registrationNo,
                    valid_until = :validUntil,
                    calculated_score = :calculatedScore,
                    summary = :summary,
                    remark = :remark,
                    last_changed_at = CURRENT_TIMESTAMP,
                    last_changed_id = :actor
                WHERE id = :id
                """;

        return jdbcClient.sql(sql)
                .param("id", id)
                .param("sequenceLabel", sequenceLabel(request.sequenceLabel()))
                .param("title", request.title())
                .param("technologyType", request.technologyType())
                .param("workCategory", request.workCategory())
                .param("applicantCount", request.applicantCount())
                .param("useYn", request.useYn() == null || request.useYn())
                .param("applicationDate", request.applicationDate())
                .param("targetField", request.targetField())
                .param("applicationNo", request.applicationNo())
                .param("registrationNo", request.registrationNo())
                .param("validUntil", request.validUntil())
                .param("calculatedScore", request.calculatedScore())
                .param("summary", request.summary())
                .param("remark", request.remark())
                .param("actor", actor)
                .update();
    }

    @Override
    public int delete(Long id) {
        return jdbcClient.sql("DELETE FROM new_technology_developments WHERE id = :id")
                .param("id", id)
                .update();
    }

    private Long sequenceLabel(String value) {
        if (value == null || value.isBlank()) return null;
        return Long.valueOf(value.trim());
    }

    private NewTechnologyDevelopment map(ResultSet rs) throws SQLException {
        return new NewTechnologyDevelopment(
                rs.getLong("id"),
                rs.getString("sequence_label"),
                rs.getString("title"),
                rs.getString("technology_type"),
                rs.getString("work_category"),
                rs.getBigDecimal("applicant_count"),
                rs.getBoolean("use_yn"),
                rs.getString("application_date"),
                rs.getBigDecimal("calculated_score"),
                rs.getString("target_field"),
                rs.getString("application_no"),
                rs.getString("registration_no"),
                rs.getString("valid_until"),
                rs.getString("summary"),
                rs.getString("remark"),
                instant(rs.getTimestamp("created_at")),
                rs.getString("created_id"),
                instant(rs.getTimestamp("last_changed_at")),
                rs.getString("last_changed_id")
        );
    }

    private Instant instant(Timestamp value) {
        return value == null ? null : value.toInstant();
    }

    private boolean text(String value) {
        return value != null && !value.trim().isEmpty();
    }

    private JdbcClient.StatementSpec bind(JdbcClient.StatementSpec statement, Map<String, Object> params) {
        JdbcClient.StatementSpec bound = statement;
        for (var entry : params.entrySet()) {
            bound = bound.param(entry.getKey(), entry.getValue());
        }
        return bound;
    }
}
