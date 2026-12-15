package com.cheil.batch.noticecleanup.adapter.out.persistence;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface SystemNoticeCleanupMapper {
    String findEnabledRetentionDays();

    int deleteExpiredNonSystemNotices(@Param("retentionDays") int retentionDays);
}
