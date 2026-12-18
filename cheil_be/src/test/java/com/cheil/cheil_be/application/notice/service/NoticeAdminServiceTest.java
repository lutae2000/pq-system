package com.cheil.cheil_be.application.notice.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import com.cheil.cheil_be.application.common.exception.ApplicationException;
import com.cheil.cheil_be.application.notice.port.out.NoticeRepository;
import com.cheil.cheil_be.application.notice.port.in.NoticeAdminUseCase.NoticeListScope;
import com.cheil.cheil_be.domain.notice.Notice;
import com.cheil.cheil_be.domain.notice.NoticeCategory;

class NoticeAdminServiceTest {

    private final InMemoryNoticeRepository repository = new InMemoryNoticeRepository();
    private final Clock clock = Clock.fixed(Instant.parse("2026-06-18T03:00:00Z"), ZoneOffset.UTC);
    private final NoticeAdminService service = new NoticeAdminService(repository, clock);

    @Test
    void publishedBusinessNotificationIsVisibleInDashboardForFourteenDays() {
        var publisher = new BusinessNotificationService(repository, clock);
        publisher.publish("/work-overlap/contracts", "업무중복도 계약 수정", "C0000001 용역명");

        assertThat(service.findAll(NoticeListScope.DASHBOARD)).singleElement().satisfies(notice -> {
            assertThat(notice.getTargetPath()).isEqualTo("/work-overlap/contracts");
            assertThat(notice.getPublishAt()).isEqualTo("2026-06-18 12:00");
            assertThat(notice.getExposureEndAt()).isEqualTo("2026-07-02 12:00");
        });
        assertThat(service.findAll(NoticeListScope.ADMIN)).isEmpty();
        assertThat(service.findDashboard(NoticeCategory.SY).notices()).isEmpty();
        assertThat(service.findDashboard(NoticeCategory.BUSINESS).notices())
                .extracting(Notice::getType).containsExactly("BUSINESS");

        var later = new NoticeAdminService(repository, Clock.offset(clock, Duration.ofDays(15)));
        assertThat(later.findAll(NoticeListScope.DASHBOARD)).isEmpty();
    }

    @Test
    void findAllForSystemNoticeReturnsOnlyNoticesVisibleToday() {
        repository.put(new Notice(
                true,
                "visible",
                "2026-06-18 23:59",
                "2026-06-18 00:00",
                "VISIBLE",
                true,
                "2026-06-18 09:00",
                "visible",
                null,
                "system"
        ));
        repository.put(new Notice(
                true,
                "future publish",
                "2026-06-18 23:59",
                "2026-06-18 00:00",
                "FUTURE",
                true,
                "2026-06-18 13:00",
                "future publish",
                null,
                "system"
        ));
        repository.put(new Notice(
                true,
                "expired",
                "2026-06-17 23:59",
                "2026-06-17 00:00",
                "EXPIRED",
                true,
                "2026-06-17 09:00",
                "expired",
                null,
                "system"
        ));
        repository.put(new Notice(
                false,
                "inactive",
                "2026-06-18 23:59",
                "2026-06-18 00:00",
                "INACTIVE",
                true,
                "2026-06-18 09:00",
                "inactive",
                null,
                "system"
        ));

        List<Notice> result = service.findAll(NoticeListScope.DASHBOARD);

        assertThat(result).extracting(Notice::getId).containsExactly("VISIBLE");
    }

    @Test
    void reportsNextVisibilityChangeForScheduledNotices() {
        repository.put(new Notice(true, "scheduled", "2026-06-18 12:25", "2026-06-18 12:15", "N1", false,
                "2026-06-18 12:10", "예약 공지", null, "SY"));

        var beforeStart = service.findDashboard(NoticeCategory.SY);
        assertThat(beforeStart.notices()).isEmpty();
        assertThat(beforeStart.refreshAfterMillis()).isEqualTo(Duration.ofMinutes(15).toMillis() + 1);

        var atEnd = new NoticeAdminService(repository, Clock.offset(clock, Duration.ofMinutes(25))).findDashboard(NoticeCategory.SY);
        assertThat(atEnd.notices()).extracting(Notice::getId).containsExactly("N1");
        assertThat(atEnd.refreshAfterMillis()).isEqualTo(1L);

        var afterEnd = new NoticeAdminService(repository, Clock.offset(clock, Duration.ofMinutes(25).plusMillis(1)))
                .findDashboard(NoticeCategory.SY);
        assertThat(afterEnd.notices()).isEmpty();
        assertThat(afterEnd.refreshAfterMillis()).isNull();
    }

    @Test
    void findAllForAdminReturnsOnlySystemNoticesSortedByPublishAtDesc() {
        repository.put(new Notice(
                true,
                "older",
                "2026-06-18 23:59",
                "2026-06-18 00:00",
                "OLD",
                true,
                "2026-06-18 09:00",
                "older",
                null,
                "SY"
        ));
        repository.put(new Notice(
                true,
                "newer",
                "2026-06-18 23:59",
                "2026-06-18 00:00",
                "NEW",
                true,
                "2026-06-18 10:00",
                "newer",
                null,
                "SY"
        ));
        repository.put(new Notice(
                true,
                "other notice type",
                "2026-06-18 23:59",
                "2026-06-18 00:00",
                "OTHER",
                true,
                "2026-06-18 11:00",
                "other notice type",
                null,
                "BC"
        ));
        repository.put(new Notice(
                true,
                "legacy system label",
                "2026-06-18 23:59",
                "2026-06-18 00:00",
                "LEGACY",
                true,
                "2026-06-18 12:00",
                "legacy system label",
                null,
                "system"
        ));

        List<Notice> result = service.findAll(NoticeListScope.ADMIN);

        assertThat(result).extracting(Notice::getId).containsExactly("NEW", "OLD");
    }

    @Test
    void updateKeepsExistingExposureScheduleWhenRequestOmitsIt() {
        repository.put(new Notice(
                true,
                "old content",
                "2026-06-30 18:00",
                "2026-06-30 09:00",
                "N001",
                false,
                "2026-06-30 09:00",
                "old title",
                null,
                "system"
        ));

        Notice updated = service.update("N001", new Notice(
                true,
                "new content",
                null,
                null,
                "N001",
                true,
                null,
                "new title",
                "/notice/N001",
                "system"
        ));

        assertThat(updated.getContent()).isEqualTo("new content");
        assertThat(updated.getTitle()).isEqualTo("new title");
        assertThat(updated.getExposureStartAt()).isEqualTo("2026-06-30 09:00");
        assertThat(updated.getExposureEndAt()).isEqualTo("2026-06-30 18:00");
        assertThat(updated.getPublishAt()).isEqualTo("2026-06-30 09:00");
    }

    @Test
    void createRejectsMalformedDateInsteadOfFailingDuringPersistence() {
        assertThatThrownBy(() -> service.create(new Notice(
                true,
                "content",
                "2026/06/30 18:00",
                "2026-06-30 09:00",
                null,
                false,
                "2026-06-30 09:00",
                "title",
                null,
                "system"
        )))
                .isInstanceOf(ApplicationException.class)
                .hasMessageContaining("exposureEndAt");
    }

    private static final class InMemoryNoticeRepository implements NoticeRepository {

        private static final DateTimeFormatter NOTICE_TIME_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");
        private final Map<String, Notice> notices = new HashMap<>();

        @Override
        public List<Notice> findActiveNoticesEndingAtOrAfter(LocalDateTime cutoff, NoticeCategory category) {
            return notices.values().stream()
                    .filter(Notice::isActive)
                    .filter(notice -> category == null || NoticeCategory.fromType(notice.getType()) == category)
                    .filter(notice -> !LocalDateTime.parse(notice.getExposureEndAt(), NOTICE_TIME_FORMAT).isBefore(cutoff))
                    .toList();
        }

        @Override
        public List<Notice> findSystemNotices() {
            return notices.values().stream()
                    .filter(notice -> "SY".equalsIgnoreCase(notice.getType()))
                    .toList();
        }

        @Override
        public Optional<Notice> findById(String noticeId) {
            return Optional.ofNullable(notices.get(noticeId));
        }

        @Override
        public boolean existsById(String noticeId) {
            return notices.containsKey(noticeId);
        }

        @Override
        public Notice save(Notice notice) {
            notices.put(notice.getId(), notice);
            return notice;
        }

        @Override
        public void deleteById(String noticeId) {
            notices.remove(noticeId);
        }

        void put(Notice notice) {
            notices.put(notice.getId(), notice);
        }
    }
}
