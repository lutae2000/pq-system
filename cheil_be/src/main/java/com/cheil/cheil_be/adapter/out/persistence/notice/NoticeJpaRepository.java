package com.cheil.cheil_be.adapter.out.persistence.notice;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import com.cheil.cheil_be.application.notice.model.NoticeChanged;
import com.cheil.cheil_be.application.notice.port.out.NoticeRepository;
import com.cheil.cheil_be.domain.notice.Notice;
import com.cheil.cheil_be.domain.notice.NoticeCategory;

@Repository
@RequiredArgsConstructor
public class NoticeJpaRepository implements NoticeRepository {

    private final JpaNoticeRepository jpaNoticeRepository;
    private final ApplicationEventPublisher events;

    @Override
    public List<Notice> findActiveNoticesEndingAtOrAfter(LocalDateTime cutoff, NoticeCategory category) {
        var rows = category == null
                ? jpaNoticeRepository.findByActiveTrueAndExposureEndAtGreaterThanEqual(cutoff)
                : jpaNoticeRepository.findDashboardNotices(cutoff, category == NoticeCategory.SY);
        return rows.stream()
                .map(NoticeEntity::toDomain)
                .toList();
    }

    @Override
    public List<Notice> findSystemNotices() {
        return jpaNoticeRepository.findByTypeIgnoreCase("SY").stream()
                .map(NoticeEntity::toDomain)
                .toList();
    }

    @Override
    public Optional<Notice> findById(String noticeId) {
        return jpaNoticeRepository.findById(noticeId).map(NoticeEntity::toDomain);
    }

    @Override
    public boolean existsById(String noticeId) {
        return jpaNoticeRepository.existsById(noticeId);
    }

    @Override
    @Transactional
    @CacheEvict(
            cacheNames = "systemNotices",
            key = "T(com.cheil.cheil_be.common.cache.CacheKeys).systemNotices()"
    )
    public Notice save(Notice notice) {
        var existing = jpaNoticeRepository.findById(notice.getId());
        var oldCategory = existing.map(row -> NoticeCategory.fromType(row.getType())).orElse(null);
        var entity = existing.map(row -> {
            row.updateFrom(notice);
            return row;
        }).orElseGet(() -> NoticeEntity.from(notice));
        Notice saved = jpaNoticeRepository.save(entity).toDomain();
        var category = NoticeCategory.fromType(saved.getType());
        events.publishEvent(new NoticeChanged(category));
        if (oldCategory != null && oldCategory != category) {
            events.publishEvent(new NoticeChanged(oldCategory));
        }
        return saved;
    }

    @Override
    @Transactional
    @CacheEvict(
            cacheNames = "systemNotices",
            key = "T(com.cheil.cheil_be.common.cache.CacheKeys).systemNotices()"
    )
    public void deleteById(String noticeId) {
        jpaNoticeRepository.findById(noticeId).ifPresent(entity -> {
            jpaNoticeRepository.delete(entity);
            events.publishEvent(new NoticeChanged(NoticeCategory.fromType(entity.getType())));
        });
    }
}
