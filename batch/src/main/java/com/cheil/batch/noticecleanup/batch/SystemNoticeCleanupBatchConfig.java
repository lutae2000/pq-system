package com.cheil.batch.noticecleanup.batch;

import com.cheil.batch.common.batch.BatchMetrics;
import com.cheil.batch.noticecleanup.application.port.in.CleanupSystemNoticesUseCase;
import org.springframework.batch.core.job.Job;
import org.springframework.batch.core.job.builder.JobBuilder;
import org.springframework.batch.core.repository.JobRepository;
import org.springframework.batch.core.step.Step;
import org.springframework.batch.core.step.builder.StepBuilder;
import org.springframework.batch.infrastructure.repeat.RepeatStatus;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.transaction.PlatformTransactionManager;

@Configuration
public class SystemNoticeCleanupBatchConfig {
    private static final String JOB_NAME = "systemNoticeCleanupJob";

    @Bean
    Job systemNoticeCleanupJob(JobRepository jobRepository, Step systemNoticeCleanupStep, BatchMetrics metrics) {
        metrics.initializeJob(JOB_NAME);
        return new JobBuilder(JOB_NAME, jobRepository).start(systemNoticeCleanupStep).build();
    }

    @Bean
    Step systemNoticeCleanupStep(JobRepository jobRepository, PlatformTransactionManager transactionManager,
                                 CleanupSystemNoticesUseCase cleanup, BatchMetrics metrics) {
        metrics.initializeRecords(JOB_NAME, "deleted");
        return new StepBuilder("systemNoticeCleanupStep", jobRepository)
                .tasklet((contribution, chunkContext) -> {
                    int deleted = cleanup.cleanup();
                    contribution.getStepExecution().getExecutionContext().putInt("deletedCount", deleted);
                    metrics.recordRecords(JOB_NAME, "deleted", deleted);
                    return RepeatStatus.FINISHED;
                }, transactionManager)
                .build();
    }
}
