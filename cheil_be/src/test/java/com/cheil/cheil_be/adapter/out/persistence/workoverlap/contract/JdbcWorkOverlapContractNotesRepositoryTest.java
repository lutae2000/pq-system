package com.cheil.cheil_be.adapter.out.persistence.workoverlap.contract;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;

import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContact;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapTeamComment;
import com.cheil.cheil_be.common.crypto.Aes256CryptoService;
import com.cheil.cheil_be.common.logging.SensitiveValueMasker;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.core.io.ClassPathResource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;

class JdbcWorkOverlapContractNotesRepositoryTest {
    @Test
    @EnabledIfEnvironmentVariable(named = "WORK_OVERLAP_NOTES_TEST_JDBC_URL", matches = ".+")
    void storesEncryptedContactsAndKeepsCommentAndAuditTimesInPostgres() {
        // The opt-in test uses a fresh PostgreSQL database owned by the test runner.
        var dataSource = new DriverManagerDataSource(System.getenv("WORK_OVERLAP_NOTES_TEST_JDBC_URL"));
        var setup = new JdbcTemplate(dataSource);
        setup.execute("CREATE SCHEMA cheileng");
        setup.execute("CREATE TABLE cheileng.work_overlap_contracts (contract_no varchar(8) PRIMARY KEY)");
        setup.update("INSERT INTO cheileng.work_overlap_contracts VALUES ('ABC'), ('OTHER')");
        new ResourceDatabasePopulator(new ClassPathResource("db/migration/V142__add_work_overlap_contract_contacts_and_team_comments.sql"))
                .execute(dataSource);

        var jdbc = JdbcClient.create(dataSource);
        var repository = new JdbcWorkOverlapContractNotesRepository(jdbc, new Aes256CryptoService("work-overlap-notes-integration"));
        var company = WorkOverlapContact.Group.COMPANY;
        var partner = WorkOverlapContact.Group.JOINT_CONTRACTOR;
        var input = new WorkOverlapContact.Input("검토", "설계", "담당자", "010-0000-0000");
        var contact = repository.insertContact("ABC", company, input, "creator").orElseThrow();
        repository.insertContact("ABC", partner, input, "creator").orElseThrow();

        String ciphertext = jdbc.sql("SELECT phone_ciphertext FROM work_overlap_contract_contacts WHERE id = :id")
                .param("id", contact.id()).query(String.class).single();
        assertThat(ciphertext).startsWith("v1:").doesNotContain(input.phone());
        assertThatThrownBy(() -> setup.update("UPDATE cheileng.work_overlap_contract_contacts SET phone_ciphertext = ? WHERE id = ?",
                input.phone(), contact.id())).isInstanceOf(DataIntegrityViolationException.class);
        assertThat(repository.findContacts("ABC", company, PageRequest.of(0, 1)).getContent()).containsExactly(contact);
        assertThat(repository.updateContact("OTHER", company, contact.id(), input, "editor")).isEmpty();
        assertThat(repository.updateContact("ABC", partner, contact.id(), input, "editor")).isEmpty();
        assertThat(repository.insertContact("MISSING", company, input, "creator")).isEmpty();
        repository.updateContact("ABC", company, contact.id(), new WorkOverlapContact.Input(null, null, "담당자", null), "editor").orElseThrow();
        assertThat(jdbc.sql("SELECT created_id || ':' || last_changed_id FROM work_overlap_contract_contacts WHERE id = :id")
                .param("id", contact.id()).query(String.class).single()).isEqualTo("creator:editor");

        Instant addedAt = Instant.parse("2026-12-02T23:30:00Z");
        var first = repository.insertComment("ABC", new WorkOverlapTeamComment.Input("담당자", "첫째"), addedAt, "creator").orElseThrow();
        var later = repository.insertComment("ABC", new WorkOverlapTeamComment.Input("담당자", "둘째"), addedAt.plusSeconds(60), "creator")
                .orElseThrow();
        var updated = repository.updateComment("ABC", first.id(), new WorkOverlapTeamComment.Input("담당자", "수정"), "editor").orElseThrow();
        assertThat(updated.commentedAt()).isEqualTo(addedAt);
        assertThat(repository.findComments("ABC", PageRequest.of(0, 1)).getTotalElements()).isEqualTo(2);
        assertThat(repository.findComments("ABC", PageRequest.of(0, 1)).getContent()).containsExactly(later);
        assertThat(repository.findComments("ABC", PageRequest.of(1, 1)).getContent()).containsExactly(updated);
        assertThat(repository.findCommentCreator("ABC", first.id())).contains("creator");
        assertThat(repository.findCommentCreator("OTHER", first.id())).isEmpty();
        assertThat(repository.deleteComment("OTHER", first.id())).isFalse();
        assertThat(jdbc.sql("""
                SELECT created_id = 'creator' AND last_changed_id = 'editor'
                    AND created_at <> commented_at AND last_changed_at >= created_at
                FROM work_overlap_contract_team_comments WHERE id = :id
                """).param("id", first.id()).query(Boolean.class).single()).isTrue();
        assertThat(repository.deleteComment("ABC", first.id())).isTrue();
        assertThat(repository.findCommentCreator("ABC", first.id())).isEmpty();
        assertThat(repository.deleteContact("ABC", company, contact.id())).isTrue();
        setup.update("DELETE FROM cheileng.work_overlap_contracts WHERE contract_no = 'ABC'");
        assertThat(repository.findContacts("ABC", partner, PageRequest.of(0, 1))).isEmpty();
        assertThat(repository.findComments("ABC", PageRequest.of(0, 1))).isEmpty();
    }

    @Test
    void masksPhoneInApiAuditPayloads() {
        assertThat(SensitiveValueMasker.mask("{\"name\":\"담당자\",\"phone\":\"010-0000-0000\"}"))
                .isEqualTo("{\"name\":\"담당자\",\"phone\":\"***\"}");
        assertThat(SensitiveValueMasker.mask("{\"phone\":\"010\\\"0000\",\"name\":\"담당자\"}"))
                .isEqualTo("{\"phone\":\"***\",\"name\":\"담당자\"}");
    }
}
