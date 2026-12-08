package com.cheil.cheil_be.application.notice.model;

import com.cheil.cheil_be.domain.notice.Notice;
import java.util.List;

public record NoticeDashboard(List<Notice> notices, Long refreshAfterMillis) {}
