package com.cheil.cheil_be.adapter.out.persistence.companyperformance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.cheil.cheil_be.application.common.exception.ApplicationException;
import com.cheil.cheil_be.application.relatedprojecthistory.condition.ProjectHistoryConditionJsonCodec;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.simple.JdbcClient;

class CompanyPerformanceDocumentTargetQueryRepositoryAdapterTest {
    private final JdbcClient jdbcClient = mock(JdbcClient.class);
    private final CompanyPerformanceDocumentTargetQueryRepositoryAdapter repository =
            new CompanyPerformanceDocumentTargetQueryRepositoryAdapter(jdbcClient);
    private final ProjectHistoryConditionJsonCodec codec = new ProjectHistoryConditionJsonCodec();

    @Test
    @SuppressWarnings("unchecked")
    void usesCompactDateParametersAndMatchesConstructionKindsByPerformanceSeq() {
        var statement = mock(JdbcClient.StatementSpec.class);
        JdbcClient.MappedQuerySpec<Long> query = mock(JdbcClient.MappedQuerySpec.class);
        when(jdbcClient.sql(anyString())).thenReturn(statement);
        when(statement.params(anyMap())).thenReturn(statement);
        when(statement.query(Long.class)).thenReturn(query);
        when(query.list()).thenReturn(List.of(123L));

        var conditions = codec.parse("""
                [{"conditionType":"constructionKind","level1Code":"16","level2Code":"01","level3Code":"05"},
                 {"conditionType":"constructionKind","level1Code":"16","level2Code":"01","level3Code":"10",
                  "logicalOperator":"OR","orGroupStart":0},
                 {"conditionType":"general","generalCode":"C0105C1","operator":">=","value":"2021-12-02",
                  "logicalOperator":"AND"},
                 {"conditionType":"general","generalCode":"C0104C1","operator":"BETWEEN","valueType":"date",
                  "value":"2020-01-01","valueTo":"20201231","logicalOperator":"AND"}]
                """);

        assertThat(repository.findMatchingPerformanceSeqs(conditions)).containsExactly(123L);

        var sql = ArgumentCaptor.forClass(String.class);
        verify(jdbcClient).sql(sql.capture());
        assertThat(sql.getValue().replaceAll("\\s+", " "))
                .contains("cp.seq IN ( SELECT kind.seq FROM company_performance_construction_kinds kind",
                        "OR cp.seq IN (", "cp.contract_to_date >= :v2",
                        "cp.contract_from_date BETWEEN :v3 AND :vt3")
                .doesNotContain("EXISTS", "CAST(cp.contract_to_date", "CAST(cp.contract_from_date");
        verify(statement).params(argThat((Map<String, ?> parameters) ->
                "05".equals(parameters.get("l30")) && "10".equals(parameters.get("l31"))
                        && "20211202".equals(parameters.get("v2"))
                        && "20200101".equals(parameters.get("v3"))
                        && "20201231".equals(parameters.get("vt3"))));
    }

    @Test
    void rejectsInvalidCalendarDatesBeforeQuerying() {
        var conditions = codec.parse("""
                [{"conditionType":"general","generalCode":"C0105C1","operator":">=","value":"2021-02-29"}]
                """);

        assertThatThrownBy(() -> repository.findMatchingPerformanceSeqs(conditions))
                .isInstanceOf(ApplicationException.class);
        verifyNoInteractions(jdbcClient);
    }
}
