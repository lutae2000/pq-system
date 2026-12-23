package com.cheil.cheil_be.adapter.out.persistence.notice;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface JpaNoticeRepository extends JpaRepository<NoticeEntity, String> {
    @Query("""
            select n from NoticeEntity n
            where n.active = true and n.exposureEndAt >= :cutoff
            order by n.important desc, n.publishAt desc, n.id asc
            """)
    List<NoticeEntity> findDashboardNotices(@Param("cutoff") LocalDateTime cutoff);

    @Query("""
            select n from NoticeEntity n
            where n.active = true and n.exposureEndAt >= :cutoff
              and (case when upper(trim(n.type)) in ('', 'SY', 'SYSTEM') then true else false end) = :system
            order by n.important desc, n.publishAt desc, n.id asc
            """)
    List<NoticeEntity> findDashboardNotices(@Param("cutoff") LocalDateTime cutoff, @Param("system") boolean system);

    List<NoticeEntity> findByTypeIgnoreCase(String type);
}
