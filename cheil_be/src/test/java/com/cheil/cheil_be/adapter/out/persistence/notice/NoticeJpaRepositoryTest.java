package com.cheil.cheil_be.adapter.out.persistence.notice;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

import org.hibernate.cfg.AvailableSettings;
import org.hibernate.cfg.Configuration;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.jpa.repository.support.JpaRepositoryFactory;

import com.cheil.cheil_be.application.notice.service.BusinessNotificationService;
import com.cheil.cheil_be.application.notice.model.NoticeChanged;
import com.cheil.cheil_be.application.workoverlap.contract.WorkOverlapContractEngineerService;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContract;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineer;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractEngineerCreateCommand;
import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapContractEngineerRepository;
import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapContractRepository;
import com.cheil.cheil_be.domain.notice.Notice;
import com.cheil.cheil_be.domain.notice.NoticeCategory;

@ExtendWith(MockitoExtension.class)
class NoticeJpaRepositoryTest {

    @Mock
    private JpaNoticeRepository jpaNoticeRepository;

    @Mock
    private ApplicationEventPublisher events;

    @Test
    void loadsActiveNoticesWithAnInclusiveEndDateCutoff() {
        var cutoff = LocalDateTime.of(2026, 6, 30, 18, 0);
        NoticeEntity entity = NoticeEntity.from(
                new Notice(true, "content", "2026-06-30 18:00", "2026-06-30 09:00", "N002", true, "2026-06-30 09:00", "title", null, "system")
        );
        when(jpaNoticeRepository.findDashboardNotices(cutoff, true)).thenReturn(List.of(entity));

        NoticeJpaRepository repository = new NoticeJpaRepository(jpaNoticeRepository, events);

        List<Notice> result = repository.findActiveNoticesEndingAtOrAfter(cutoff, NoticeCategory.SY);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).getId()).isEqualTo("N002");
        verify(jpaNoticeRepository).findDashboardNotices(cutoff, true);
    }

    @Test
    void emitsChangesForBothSavesAndDeletes() {
        var notice = new Notice(true, "content", "2026-06-30 18:00", "2026-06-30 09:00", "N002", true,
                "2026-06-30 09:00", "title", null, "system");
        when(jpaNoticeRepository.findById("N002")).thenReturn(Optional.of(NoticeEntity.from(notice)));
        when(jpaNoticeRepository.save(any(NoticeEntity.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        var repository = new NoticeJpaRepository(jpaNoticeRepository, events);

        repository.save(notice);
        repository.deleteById("N002");

        verify(events, times(2)).publishEvent(new NoticeChanged(NoticeCategory.SY));
    }

    @Test
    void changingCategoriesRefreshesTheOldAndNewLists() {
        var system = new Notice(true, "content", "2026-06-30 18:00", "2026-06-30 09:00", "N002", true,
                "2026-06-30 09:00", "title", null, "SY");
        var business = new Notice(true, "content", "2026-06-30 18:00", "2026-06-30 09:00", "N002", false,
                "2026-06-30 09:00", "title", "/pq/company-performance", "BUSINESS");
        when(jpaNoticeRepository.findById("N002")).thenReturn(Optional.of(NoticeEntity.from(system)));
        when(jpaNoticeRepository.save(any(NoticeEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));

        new NoticeJpaRepository(jpaNoticeRepository, events).save(business);

        verify(events).publishEvent(new NoticeChanged(NoticeCategory.SY));
        verify(events).publishEvent(new NoticeChanged(NoticeCategory.BUSINESS));
    }

    @Test
    @EnabledIfEnvironmentVariable(named = "WORK_OVERLAP_NOTICE_TEST_JDBC_URL", matches = ".+")
    void storesContractNotificationsWithoutNotifyingForEngineerCreation() {
        var configuration = new Configuration().addAnnotatedClass(NoticeEntity.class)
                .setProperty(AvailableSettings.JAKARTA_JDBC_URL, System.getenv("WORK_OVERLAP_NOTICE_TEST_JDBC_URL"));
        try (var factory = configuration.buildSessionFactory(); var session = factory.openSession()) {
            var transaction = session.beginTransaction();
            try {
                session.createNativeMutationQuery("CREATE TEMP TABLE system_notices (LIKE cheileng.system_notices) ON COMMIT DROP")
                        .executeUpdate();
                var repository = new NoticeJpaRepository(
                        new JpaRepositoryFactory(session).getRepository(JpaNoticeRepository.class), events);
                var notifications = new BusinessNotificationService(repository, Clock.systemUTC());
                var engineers = mock(WorkOverlapContractEngineerRepository.class);
                when(engineers.create(any())).thenReturn(1L);
                when(engineers.findById("C0000001", 1L)).thenReturn(Optional.of(
                        new WorkOverlapContractEngineer(1L, 1, "E1", null, null, null, null, null, null, false, null, null)));
                var contracts = mock(WorkOverlapContractRepository.class);
                when(contracts.findById("C0000001")).thenReturn(Optional.of(mock(WorkOverlapContract.class)));
                var service = new WorkOverlapContractEngineerService(engineers, contracts, () -> "test");

                service.create("C0000001", new WorkOverlapContractEngineerCreateCommand(1, "E1", null, null, null, null, false, null));
                notifications.publish("/work-overlap/contracts?contractNo=C0000002", "계약 수정", "가".repeat(500));
                session.flush();

                assertThat(session.createNativeQuery("SELECT target_path FROM system_notices WHERE notice_type = 'BUSINESS'", String.class)
                        .getResultList()).containsExactly("/work-overlap/contracts?contractNo=C0000002");
                assertThat(session.createNativeQuery("SELECT char_length(content) FROM system_notices WHERE title = '계약 수정'", Integer.class)
                        .getSingleResult()).isEqualTo(255);
                var cutoff = LocalDateTime.now(ZoneId.of("Asia/Seoul"));
                assertThat(repository.findActiveNoticesEndingAtOrAfter(cutoff, NoticeCategory.BUSINESS))
                        .extracting(Notice::getTargetPath).containsExactly("/work-overlap/contracts?contractNo=C0000002");
                assertThat(repository.findActiveNoticesEndingAtOrAfter(cutoff, NoticeCategory.SY)).isEmpty();
            } finally {
                transaction.rollback();
            }
        }
    }
}
