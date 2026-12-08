package com.cheil.cheil_be.application.educationreminder.service;

import static com.cheil.cheil_be.adapter.in.web.educationreminder.EducationReminderHighlightTone.NONE;
import static com.cheil.cheil_be.adapter.in.web.educationreminder.EducationReminderHighlightTone.OVERDUE;
import static com.cheil.cheil_be.adapter.in.web.educationreminder.EducationReminderHighlightTone.UPCOMING;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;

import org.junit.jupiter.api.Test;

class EducationReminderCompletionHighlightResolverTest {

    private final EducationReminderCompletionHighlightResolver resolver = new EducationReminderCompletionHighlightResolver();

    @Test
    void highlightsDatesWithinPastSixtyDaysIncludingTodayAndBoundary() {
        LocalDate today = LocalDate.now();

        assertThat(resolve(today, today.minusDays(61))).isEqualTo(UPCOMING);
        assertThat(resolve(today.minusDays(61), today.minusDays(60))).isEqualTo(UPCOMING);
        assertThat(resolve(today.minusDays(160), today.minusDays(61))).isEqualTo(NONE);
    }

    @Test
    void highlightsAnyFutureDateInRed() {
        LocalDate today = LocalDate.now();

        assertThat(resolve(today.plusDays(1), today.minusDays(61))).isEqualTo(OVERDUE);
        assertThat(resolve(today.minusDays(61), today.plusDays(61))).isEqualTo(OVERDUE);
    }

    @Test
    void futureDateTakesPriorityOverPastDateWithinSixtyDays() {
        LocalDate today = LocalDate.now();

        assertThat(resolve(today.minusDays(5), today.plusDays(1))).isEqualTo(OVERDUE);
        assertThat(resolve(today.plusDays(1), today.minusDays(5))).isEqualTo(OVERDUE);
    }

    @Test
    void registeredEducationIsNotHighlighted() {
        LocalDate today = LocalDate.now();

        assertThat(resolver.resolve(today.toString(), "", true)).isEqualTo(NONE);
    }

    private com.cheil.cheil_be.adapter.in.web.educationreminder.EducationReminderHighlightTone resolve(
            LocalDate first, LocalDate second) {
        return resolver.resolve(first.toString(), second.toString(), false);
    }
}
