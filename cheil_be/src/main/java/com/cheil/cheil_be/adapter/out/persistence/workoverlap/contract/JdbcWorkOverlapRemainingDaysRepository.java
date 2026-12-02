package com.cheil.cheil_be.adapter.out.persistence.workoverlap.contract;

import static com.cheil.cheil_be.adapter.out.persistence.workoverlap.WorkOverlapContractEligibilitySql.LATEST_SUSPENSION;
import static com.cheil.cheil_be.adapter.out.persistence.workoverlap.WorkOverlapContractEligibilitySql.REMAINING_DAYS;

import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapRemainingDaysRepository;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class JdbcWorkOverlapRemainingDaysRepository implements WorkOverlapRemainingDaysRepository {
    private final JdbcClient jdbcClient;

    @Override
    public Map<String, Integer> findByContractNos(List<String> contractNos, String referenceDate) {
        return jdbcClient.sql("""
                SELECT contract.contract_no, eligibility.remain_date
                FROM work_overlap_contracts contract
                """ + LATEST_SUSPENSION + REMAINING_DAYS + """
                WHERE contract.contract_no IN (:contractNos)
                """)
                .param("contractNos", contractNos)
                .param("referenceDate", referenceDate)
                .query(rs -> {
                    Map<String, Integer> result = new HashMap<>();
                    while (rs.next()) {
                        result.put(rs.getString("contract_no"), rs.getObject("remain_date", Integer.class));
                    }
                    return result;
                });
    }

    @Override
    public Integer calculate(String contractNo, String serviceEnd, String managementEnd, String referenceDate) {
        return jdbcClient.sql("""
                SELECT eligibility.remain_date
                FROM (SELECT CAST(:contractNo AS varchar) AS contract_no,
                             CAST(:serviceEnd AS varchar) AS construction_complete_date,
                             CAST(:managementEnd AS varchar) AS management_service_complete_date) contract
                """ + LATEST_SUSPENSION + REMAINING_DAYS)
                .param("contractNo", contractNo)
                .param("serviceEnd", serviceEnd)
                .param("managementEnd", managementEnd)
                .param("referenceDate", referenceDate)
                .query((rs, rowNum) -> Optional.ofNullable(rs.getObject("remain_date", Integer.class)))
                .single()
                .orElse(null);
    }
}
