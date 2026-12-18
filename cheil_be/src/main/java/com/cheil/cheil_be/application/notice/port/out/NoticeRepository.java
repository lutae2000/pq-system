package com.cheil.cheil_be.application.notice.port.out;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import com.cheil.cheil_be.domain.notice.Notice;
import com.cheil.cheil_be.domain.notice.NoticeCategory;

public interface NoticeRepository {

    List<Notice> findActiveNoticesEndingAtOrAfter(LocalDateTime cutoff, NoticeCategory category);

    List<Notice> findSystemNotices();

    Optional<Notice> findById(String noticeId);

    boolean existsById(String noticeId);

    Notice save(Notice notice);

    void deleteById(String noticeId);
}
