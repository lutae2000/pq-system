package com.cheil.cheil_be.application.workoverlap.model;

import static com.cheil.cheil_be.application.common.validation.InputValues.basicDate;
import static com.cheil.cheil_be.application.common.validation.InputValues.requiredText;

import com.cheil.cheil_be.application.common.exception.ApplicationException;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

public record WorkOverlapContractSelectionCriteria(String referenceDate, int remainingDays) {
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    public static WorkOverlapContractSelectionCriteria from(String referenceDate, String remainingDays, Clock clock) {
        String date = basicDate(referenceDate, "referenceDate", false);
        if (date == null) {
            date = today(clock);
        }
        return new WorkOverlapContractSelectionCriteria(date, parseRemainingDays(remainingDays));
    }

    public static String today(Clock clock) {
        return LocalDate.now(clock.withZone(SEOUL)).format(DateTimeFormatter.BASIC_ISO_DATE);
    }

    private static int parseRemainingDays(String value) {
        String normalized = requiredText(value, "remainingDays");
        if (normalized.matches("[0-9]+")) {
            try {
                int parsed = Integer.parseInt(normalized);
                if (parsed > 0) return parsed;
            } catch (NumberFormatException ignored) {
                // Values outside the supported integer range are invalid.
            }
        }
        throw ApplicationException.badRequest("remainingDays must be a positive integer.");
    }
}
