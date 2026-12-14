package com.cheil.cheil_be.adapter.out.persistence.file;

import static org.assertj.core.api.Assertions.assertThat;

import org.hibernate.cfg.AvailableSettings;
import org.hibernate.cfg.Configuration;
import org.hibernate.dialect.PostgreSQLDialect;
import org.junit.jupiter.api.Test;
import org.springframework.data.jpa.repository.support.JpaRepositoryFactory;

class AppFileAttachmentJpaRepositoryTest {
    @Test
    void validatesTheAttachmentListQueryAndProjectionAgainstTheEntityMapping() {
        var configuration = new Configuration()
                .addAnnotatedClass(AppFileAttachmentEntity.class)
                .setProperty(AvailableSettings.DIALECT, PostgreSQLDialect.class.getName())
                .setProperty(AvailableSettings.ALLOW_METADATA_ON_BOOT, "false");

        try (var factory = configuration.buildSessionFactory(); var session = factory.openSession()) {
            var repository = new JpaRepositoryFactory(session).getRepository(AppFileAttachmentJpaRepository.class);

            assertThat(repository).isNotNull();
        }
    }
}
