package com.cheil.cheil_be.adapter.out.persistence.notice;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface JpaNoticeRepository extends JpaRepository<NoticeEntity, String> {
    List<NoticeEntity> findByActiveTrueAndExposureEndAtGreaterThanEqual(LocalDateTime cutoff);

    @Query("""
            select n from NoticeEntity n
            where n.active = true and n.exposureEndAt >= :cutoff
              and (case when upper(trim(n.type)) in ('', 'SY', 'SYSTEM') then true else false end) = :system
            """)
    List<NoticeEntity> findDashboardNotices(@Param("cutoff") LocalDateTime cutoff, @Param("system") boolean system);

    List<NoticeEntity> findByTypeIgnoreCase(String type);
}
