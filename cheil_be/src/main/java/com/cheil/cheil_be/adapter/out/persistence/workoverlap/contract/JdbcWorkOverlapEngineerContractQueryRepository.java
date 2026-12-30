package com.cheil.cheil_be.adapter.out.persistence.workoverlap.contract;

import static com.cheil.cheil_be.adapter.out.persistence.workoverlap.WorkOverlapContractEligibilitySql.LATEST_SUSPENSION;
import static com.cheil.cheil_be.adapter.out.persistence.workoverlap.WorkOverlapContractEligibilitySql.REMAINING_DAYS;
import static com.cheil.cheil_be.adapter.out.persistence.workoverlap.WorkOverlapContractEligibilitySql.SELECTION_FIELDS;

import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapEngineerContract;
import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapEngineerContractQueryRepository;
import java.sql.Types;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class JdbcWorkOverlapEngineerContractQueryRepository implements WorkOverlapEngineerContractQueryRepository {
    private static final String SOURCE = """
            FROM work_overlap_contracts contract
            """ + LATEST_SUSPENSION + REMAINING_DAYS + """
            LEFT JOIN LATERAL (
                SELECT assignment.engr_id, assignment.participation_type, assignment.pq_target_yn
                FROM work_overlap_contract_engineers assignment
                WHERE assignment.contract_no = contract.contract_no AND assignment.engr_id = :engineerId
                ORDER BY assignment.sequence_no DESC NULLS LAST
                LIMIT 1
            ) e ON TRUE
            LEFT JOIN LATERAL (
                SELECT history.id, history.before_engr_id, history.after_engr_id
                FROM work_overlap_contract_engineer_histories history
                WHERE history.contract_no = contract.contract_no
                  AND (history.before_engr_id = :engineerId OR history.after_engr_id = :engineerId)
                ORDER BY history.created_at DESC, history.id DESC
                LIMIT 1
            ) h ON TRUE
            WHERE (e.engr_id IS NOT NULL OR h.id IS NOT NULL)
              AND (
                  :excludeCompleted = FALSE
                  OR dates.service_end IS NULL
                  OR dates.service_end >= CAST(:referenceDate AS date)
                  OR (
                      (dates.stop_start IS NOT NULL OR dates.stop_end IS NOT NULL)
                      AND (dates.stop_start IS NULL OR dates.stop_start <= CAST(:referenceDate AS date))
                      AND (dates.stop_end IS NULL OR dates.stop_end >= CAST(:referenceDate AS date))
                  )
              )
            """;

    private final JdbcClient jdbcClient;

    @Override
    public Page<WorkOverlapEngineerContract> findByEngineer(
            String engineerId, String referenceDate, int remainingDays, Integer taskPeriodDays,
            boolean excludeCompleted, Pageable pageable
    ) {
        long total = bind("SELECT COUNT(*) " + SOURCE, engineerId, referenceDate, excludeCompleted)
                .query(Long.class)
                .single();
        if (total == 0) return Page.empty(pageable);

        var rows = bind("""
                SELECT
                    contract.contract_no,
                    contract.service_type,
                    contract.client_name,
                    contract.supervising_department_code,
                    contract.public_contract_yn,
                    contract.service_name,
                    contract.construction_start_date,
                    contract.construction_complete_date,
                    contract.management_service_complete_date,
                    suspension.stop_start_date AS construction_stop_from_date,
                    suspension.stop_end_date AS construction_stop_to_date,
                    suspension.restart_date AS restart_date,
                    contract.contract_amount,
                    contract.share_amount,
                    contract.performance_certification,
                    contract.participate_list_document,
                    contract.cems_confirm,
                    contract.cems_registered,
                    contract.remark,
                    contract.created_at,
                    contract.created_id,
                    contract.last_changed_at,
                    contract.last_changed_id,
                    e.participation_type,
                    e.pq_target_yn,
                    h.before_engr_id,
                    h.after_engr_id,
                    (e.engr_id IS NOT NULL) AS assigned_engineer,
                    (h.id IS NOT NULL) AS engineer_history_yn,
                    CASE WHEN dates.service_end IS NOT NULL AND :taskPeriodDays IS NOT NULL
                         THEN LEAST(dates.service_end - CAST(:referenceDate AS date) + 1, :taskPeriodDays)
                    END AS recognized_days,
                """ + SELECTION_FIELDS + SOURCE + """
                ORDER BY SERVICE_TYPE DESC, NULLIF(BTRIM(contract.construction_start_date), '') ASC NULLS LAST,
                         contract.contract_no ASC
                LIMIT :limit OFFSET :offset
                """, engineerId, referenceDate, excludeCompleted)
                .param("taskPeriodDays", taskPeriodDays, Types.INTEGER)
                .param("remainingDays", remainingDays)
                .param("limit", pageable.getPageSize())
                .param("offset", pageable.getOffset())
                .query((rs, rowNum) -> new WorkOverlapEngineerContract(
                        rs.getString("contract_no"),
                        rs.getString("service_type"),
                        rs.getString("client_name"),
                        rs.getString("supervising_department_code"),
                        rs.getBoolean("public_contract_yn"),
                        rs.getString("service_name"),
                        rs.getString("construction_start_date"),
                        rs.getString("construction_complete_date"),
                        rs.getString("management_service_complete_date"),
                        rs.getString("construction_stop_from_date"),
                        rs.getString("construction_stop_to_date"),
                        rs.getString("restart_date"),
                        rs.getBigDecimal("contract_amount"),
                        rs.getBigDecimal("share_amount"),
                        rs.getBoolean("performance_certification"),
                        rs.getBoolean("participate_list_document"),
                        rs.getBoolean("cems_confirm"),
                        rs.getBoolean("cems_registered"),
                        rs.getString("remark"),
                        rs.getString("created_at"),
                        rs.getString("created_id"),
                        rs.getString("last_changed_at"),
                        rs.getString("last_changed_id"),
                        rs.getString("participation_type"),
                        rs.getObject("pq_target_yn", Boolean.class),
                        rs.getObject("remain_date", Integer.class),
                        rs.getObject("recognized_days", Integer.class),
                        rs.getObject("check_yn", Boolean.class),
                        rs.getString("before_engr_id"),
                        rs.getString("after_engr_id"),
                        rs.getObject("engineer_history_yn", Boolean.class),
                        rs.getBoolean("assigned_engineer")
                ))
                .list();
        return new PageImpl<>(rows, pageable, total);
    }

    private JdbcClient.StatementSpec bind(String sql, String engineerId, String referenceDate, boolean excludeCompleted) {
        return jdbcClient.sql(sql)
                .param("engineerId", engineerId)
                .param("referenceDate", referenceDate)
                .param("excludeCompleted", excludeCompleted);
    }
}
