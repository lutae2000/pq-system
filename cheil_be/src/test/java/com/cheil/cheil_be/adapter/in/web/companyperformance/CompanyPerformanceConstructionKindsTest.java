package com.cheil.cheil_be.adapter.in.web.companyperformance;

import static org.mockito.Mockito.mock;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.DriverManager;

import com.cheil.cheil_be.adapter.out.persistence.companyperformance.CompanyPerformanceConstructionKindRepositoryAdapter;
import com.cheil.cheil_be.application.companyperformance.port.in.CompanyPerformanceAdminUseCase;
import com.cheil.cheil_be.application.companyperformance.port.in.CompanyPerformanceEngineerUseCase;
import com.cheil.cheil_be.application.companyperformance.service.CompanyPerformanceConstructionKindQueryService;
import com.cheil.cheil_be.application.companyperformance.service.CompanyPerformanceContractPeriodQueryService;
import com.cheil.cheil_be.application.companyperformance.service.CompanyPerformanceMatchService;
import com.cheil.cheil_be.application.companyperformance.service.CompanyPerformanceOutlineQueryService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class CompanyPerformanceConstructionKindsTest {

    @Test
    @EnabledIfEnvironmentVariable(named = "COMPANY_PERFORMANCE_TEST_JDBC_URL", matches = ".+")
    void returnsSavedKindsEvenWhenTheirCodeIsInactiveOrMissing() throws Exception {
        try (var connection = DriverManager.getConnection(System.getenv("COMPANY_PERFORMANCE_TEST_JDBC_URL"));
                var statement = connection.createStatement()) {
            statement.execute("""
                    CREATE TEMP TABLE company_performance_construction_kinds (
                        id bigint, seq bigint, level1_code text, level2_code text, level3_code text
                    )
                    """);
            statement.execute("""
                    CREATE TEMP TABLE construction_type (
                        level1_code text, level2_code text, level3_code text, use_yn boolean
                    )
                    """);
            statement.executeUpdate("""
                    INSERT INTO company_performance_construction_kinds VALUES
                        (1, 10, 'A', '01', '01'), (2, 10, 'A', '01', '02'),
                        (3, 10, 'A', '01', '03'), (4, 20, 'A', '01', '01')
                    """);
            statement.executeUpdate("""
                    INSERT INTO construction_type VALUES ('A', '01', '01', true), ('A', '01', '02', false)
                    """);

            var repository = new CompanyPerformanceConstructionKindRepositoryAdapter(
                    JdbcClient.create(new SingleConnectionDataSource(connection, true)));
            var controller = new CompanyPerformanceController(
                    mock(CompanyPerformanceAdminUseCase.class),
                    mock(CompanyPerformanceContractPeriodQueryService.class),
                    new CompanyPerformanceConstructionKindQueryService(repository),
                    mock(CompanyPerformanceEngineerUseCase.class),
                    mock(CompanyPerformanceMatchService.class),
                    mock(CompanyPerformanceOutlineQueryService.class));
            var mvc = MockMvcBuilders.standaloneSetup(controller).build();

            mvc.perform(get("/pq/company-performances/10/construction-kinds"))
                    .andExpect(status().isOk())
                    .andExpect(content().json("""
                            [
                                {"id":1,"seq":10,"level1Code":"A","level2Code":"01","level3Code":"01"},
                                {"id":2,"seq":10,"level1Code":"A","level2Code":"01","level3Code":"02"},
                                {"id":3,"seq":10,"level1Code":"A","level2Code":"01","level3Code":"03"}
                            ]
                            """));
            mvc.perform(get("/pq/company-performances/30/construction-kinds"))
                    .andExpect(status().isOk())
                    .andExpect(content().json("[]"));
        }
    }
}
