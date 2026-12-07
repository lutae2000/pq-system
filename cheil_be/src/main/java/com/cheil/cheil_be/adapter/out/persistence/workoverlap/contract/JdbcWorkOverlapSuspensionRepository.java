package com.cheil.cheil_be.adapter.out.persistence.workoverlap.contract;

import java.util.List;
import java.util.Optional;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapSuspension;
import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapSuspensionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class JdbcWorkOverlapSuspensionRepository implements WorkOverlapSuspensionRepository {
    private final JdbcClient jdbcClient;

    @Override
    public Optional<String> findContractName(String contractNo) {
        return jdbcClient.sql("SELECT service_name FROM work_overlap_contracts WHERE contract_no = :contractNo")
                .param("contractNo", contractNo).query(String.class).optional();
    }

    @Override
    public List<WorkOverlapSuspension> list(String contractNo) {
        return jdbcClient.sql("""
                SELECT id, row_no, stop_start_date, stop_end_date, restart_date
                FROM work_overlap_contract_period_histories
                WHERE contract_no = :contractNo
                ORDER BY row_no
                """).param("contractNo", contractNo)
                .query((rs, rowNum) -> new WorkOverlapSuspension(rs.getLong("id"), rs.getLong("row_no"), rs.getString("stop_start_date"),
                        rs.getString("stop_end_date"), rs.getString("restart_date")))
                .list();
    }

    @Override
    public boolean save(String contractNo, WorkOverlapSuspension input, String actor) {
        // Keep number allocation for the same contract in order until the insert commits.
        if (input.id() == null && jdbcClient.sql("""
                SELECT contract_no FROM work_overlap_contracts
                WHERE contract_no = :contractNo FOR NO KEY UPDATE
                """).param("contractNo", contractNo).query(String.class).optional().isEmpty()) {
            return false;
        }
        var statement = input.id() == null
                ? jdbcClient.sql("""
                        INSERT INTO work_overlap_contract_period_histories
                            (contract_no, row_no, stop_start_date, stop_end_date, restart_date,
                             created_id, last_changed_id)
                        SELECT :contractNo, COALESCE(MAX(row_no), 0) + 1, :start, :end, :restart,
                               :actor, :actor
                        FROM work_overlap_contract_period_histories
                        WHERE contract_no = :contractNo
                        """)
                : jdbcClient.sql("""
                        UPDATE work_overlap_contract_period_histories
                        SET stop_start_date = :start, stop_end_date = :end, restart_date = :restart,
                            last_changed_at = CURRENT_TIMESTAMP, last_changed_id = :actor
                        WHERE contract_no = :contractNo AND id = :id
                        """).param("id", input.id());
        return statement.param("contractNo", contractNo).param("start", input.stopStartDate())
                .param("end", input.stopEndDate()).param("restart", input.restartDate())
                .param("actor", actor).update() == 1;
    }

    @Override
    public boolean delete(String contractNo, long id) {
        return jdbcClient.sql("""
                DELETE FROM work_overlap_contract_period_histories
                WHERE contract_no = :contractNo AND id = :id
                """).param("contractNo", contractNo).param("id", id).update() == 1;
    }
}
