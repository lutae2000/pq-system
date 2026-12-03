package com.cheil.cheil_be.adapter.out.persistence.companyperformance;

import static com.cheil.cheil_be.adapter.out.persistence.relatedprojecthistory.ProjectHistoryJdbcPredicate.addEquals;
import static com.cheil.cheil_be.application.common.exception.ApplicationException.badRequest;
import static com.cheil.cheil_be.application.common.validation.InputValues.basicDate;

import com.cheil.cheil_be.application.companyperformance.port.out.CompanyPerformanceDocumentTargetQueryRepository;
import com.cheil.cheil_be.application.relatedprojecthistory.condition.ProjectHistoryCondition;
import com.cheil.cheil_be.application.relatedprojecthistory.condition.ProjectHistoryConditionGroups;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Repository
@RequiredArgsConstructor
public class CompanyPerformanceDocumentTargetQueryRepositoryAdapter
        implements CompanyPerformanceDocumentTargetQueryRepository {

    private static final Set<String> COMPARISON_OPERATORS = Set.of("=", "!=", ">=", "<=", ">", "<", "LIKE", "BETWEEN");
    private static final Map<String, String> GENERAL_COLUMNS = Map.of(
            "C0101C1", "cp.job_name",
            "C0102C1", "cp.client_kind",
            "C0104C1", "cp.contract_from_date",
            "C0105C1", "cp.contract_to_date",
            "C0107C1", "cp.contract_amt",
            "C0108C1", "cp.own_amt",
            "C0109C1", "cp.job_type",
            "C0110C1", "cp.summary"
    );

    private final JdbcClient jdbcClient;

    @Override
    public List<Long> findMatchingPerformanceSeqs(List<ProjectHistoryCondition> conditions) {
        if (conditions.isEmpty()) return List.of();
        Map<String, Object> parameters = new HashMap<>();
        var groups = new ProjectHistoryConditionGroups<String>(
                (left, right) -> "(" + left + " AND " + right + ")",
                (left, right) -> "(" + left + " OR " + right + ")");

        for (int index = 0; index < conditions.size(); index++) {
            ProjectHistoryCondition condition = conditions.get(index);
            String fragment = condition == null ? "" : conditionFragment(condition, parameters, index);
            if (fragment.isBlank()) {
                throw badRequest("회사실적에 적용할 수 없는 조건입니다. 조건 #" + (index + 1) + "을 확인해 주세요.");
            }
            groups.add(index, condition.logicalOperator(), condition.orGroupStart(), fragment);
        }

        String sql = """
                SELECT cp.seq
                FROM company_performances cp
                WHERE cp.job_own_yn = 'Y'
                  AND (%s)
                ORDER BY cp.contract_to_date NULLS LAST, cp.seq
                """.formatted(groups.result().orElseThrow());

        return jdbcClient.sql(sql)
                .params(parameters)
                .query(Long.class)
                .list();
    }

    private String conditionFragment(
            ProjectHistoryCondition condition,
            Map<String, Object> parameters,
            int index
    ) {
        String conditionType = condition.conditionType() == null ? "" : condition.conditionType();
        if ("constructionKind".equals(conditionType)) {
            return constructionKindFragment(condition, parameters, index);
        }
        if ("outline".equals(conditionType)) {
            return outlineFragment(condition, parameters, index);
        }

        String column = GENERAL_COLUMNS.get(condition.generalCode() == null ? "" : condition.generalCode());
        return column == null ? "" : comparison(column, condition, parameters, index);
    }

    private String constructionKindFragment(
            ProjectHistoryCondition condition,
            Map<String, Object> parameters,
            int index
    ) {
        if (isBlank(condition.level1Code())) {
            return "";
        }

        List<String> predicates = new ArrayList<>();
        addEquals(predicates, parameters, "kind.level1_code", "l1" + index, condition.level1Code());
        addEquals(predicates, parameters, "kind.level2_code", "l2" + index, condition.level2Code());
        addEquals(predicates, parameters, "kind.level3_code", "l3" + index, condition.level3Code());

        return """
                cp.seq IN (
                    SELECT kind.seq
                    FROM company_performance_construction_kinds kind
                    WHERE %s
                )
                """.formatted(String.join(" AND ", predicates)).strip();
    }

    private String outlineFragment(
            ProjectHistoryCondition condition,
            Map<String, Object> parameters,
            int index
    ) {
        if (isBlank(condition.outlineCategoryCode()) && isBlank(condition.outlineSubcategoryCode())) {
            return "";
        }

        List<String> predicates = new ArrayList<>();
        addEquals(predicates, parameters, "o.cate_code", "oc" + index, condition.outlineCategoryCode());
        addEquals(predicates, parameters, "o.subcate_code", "os" + index, condition.outlineSubcategoryCode());
        String comparison = comparison("o.otln_cont", condition, parameters, index);
        if (!comparison.isBlank()) {
            predicates.add(comparison);
        }

        return """
                cp.seq IN (
                    SELECT o.seq
                    FROM company_performance_outlines o
                    WHERE %s
                )
                """.formatted(String.join(" AND ", predicates)).strip();
    }

    private String comparison(
            String column,
            ProjectHistoryCondition condition,
            Map<String, Object> parameters,
            int index
    ) {
        String value = condition.value() == null ? "" : condition.value().trim();
        if (value.isBlank()) {
            return "";
        }

        String operator = condition.operator() == null
                ? "="
                : condition.operator().trim().toUpperCase(Locale.ROOT);
        if (!COMPARISON_OPERATORS.contains(operator)) {
            throw badRequest("지원하지 않는 회사실적 조건 연산자입니다.");
        }
        boolean dateValue = "cp.contract_from_date".equals(column)
                || "cp.contract_to_date".equals(column);
        boolean numberValue = !dateValue && "number".equals(condition.valueType());
        String normalizedValue = dateValue ? basicDate(value, "조회 일자", true) : value;
        String numericText = "NULLIF(REGEXP_REPLACE(CAST(" + column + " AS TEXT), '[^0-9.-]', '', 'g'), '')";
        String leftOperand = numberValue
                ? "CASE WHEN " + numericText + " ~ '^-?[0-9]+([.][0-9]+)?$' THEN CAST(" + numericText + " AS NUMERIC) END"
                : column;
        Object typedValue = numberValue
                ? new BigDecimal(value.replace(",", ""))
                : "LIKE".equals(operator) ? "%" + normalizedValue.toLowerCase(Locale.ROOT) + "%" : normalizedValue;

        parameters.put("v" + index, typedValue);
        if ("BETWEEN".equals(operator)) {
            Object typedValueTo = numberValue
                    ? new BigDecimal(normalizeNumber(condition.valueTo()))
                    : dateValue ? basicDate(condition.valueTo(), "조회 종료 일자", true) : condition.valueTo();
            parameters.put("vt" + index, typedValueTo);
            return leftOperand + " BETWEEN :v" + index + " AND :vt" + index;
        }

        if ("LIKE".equals(operator)) {
            return "LOWER(CAST(" + column + " AS TEXT)) LIKE :v" + index;
        }
        return leftOperand + " " + operator + " :v" + index;
    }

    private String normalizeNumber(String value) {
        return (value == null ? "" : value).replace(",", "");
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
