package com.cheil.cheil_be.adapter.out.persistence.workoverlap;

public final class WorkOverlapContractEligibilitySql {

    public static final String LATEST_SUSPENSION = """
            LEFT JOIN LATERAL (
                SELECT h.id, h.stop_start_date, h.stop_end_date, h.restart_date
                FROM work_overlap_contract_period_histories h
                WHERE h.contract_no = contract.contract_no
                ORDER BY h.row_no DESC
                LIMIT 1
            ) suspension ON TRUE
            """;

    public static final String REMAINING_DAYS = """
            CROSS JOIN LATERAL (
                SELECT %s AS service_end,
                       %s AS management_end,
                       %s AS stop_start,
                       %s AS stop_end,
                       %s AS restart_date
            ) dates
            CROSS JOIN LATERAL (
                SELECT CASE WHEN dates.restart_date > CAST(:referenceDate AS date)
                            THEN dates.service_end - CAST(:referenceDate AS date) + 1
                            ELSE COALESCE(dates.management_end, dates.service_end)
                                 - COALESCE(dates.stop_end,
                                     CASE WHEN suspension.id IS NULL OR dates.management_end IS NOT NULL
                                          THEN CAST(:referenceDate AS date)
                                          ELSE dates.stop_start END) + 1
                       END AS remain_date
            ) eligibility
            """.formatted(
                    calendarDate("contract.construction_complete_date"),
                    calendarDate("contract.management_service_complete_date"),
                    calendarDate("suspension.stop_start_date"),
                    calendarDate("suspension.stop_end_date"),
                    calendarDate("suspension.restart_date")
            );

    public static final String SELECTION_FIELDS = """
            eligibility.remain_date,
            COALESCE(contract.public_contract_yn
                AND contract.service_type = '설계'
                AND eligibility.remain_date > :remainingDays, FALSE) AS check_yn
            """;

    private WorkOverlapContractEligibilitySql() {
    }

    private static String calendarDate(String column) {
        return """
                CASE WHEN BTRIM(%1$s) ~ '^[0-9]{8}$' AND pg_input_is_valid(BTRIM(%1$s), 'date')
                     THEN CAST(BTRIM(%1$s) AS date) END
                """.formatted(column).strip();
    }
}
