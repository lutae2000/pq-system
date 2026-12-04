package com.cheil.cheil_be.adapter.out.persistence.workoverlap.contract;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;

import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContact;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapTeamComment;
import com.cheil.cheil_be.application.workoverlap.contract.port.out.WorkOverlapContractNotesRepository;
import com.cheil.cheil_be.common.crypto.Aes256CryptoService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class JdbcWorkOverlapContractNotesRepository implements WorkOverlapContractNotesRepository {
    private final JdbcClient jdbc;
    private final Aes256CryptoService crypto;

    @Override
    public boolean contractExists(String contractNo) {
        return jdbc.sql("SELECT EXISTS (SELECT 1 FROM work_overlap_contracts WHERE contract_no = :contractNo)")
                .param("contractNo", contractNo).query(Boolean.class).single();
    }

    @Override
    public Page<WorkOverlapContact> findContacts(String contractNo, WorkOverlapContact.Group group, Pageable pageable) {
        var rows = jdbc.sql("""
                SELECT id, responsibility, department, name, phone_ciphertext
                FROM work_overlap_contract_contacts
                WHERE contract_no = :contractNo AND contact_group = :contactGroup
                ORDER BY id DESC LIMIT :limit OFFSET :offset
                """).param("contractNo", contractNo).param("contactGroup", group.name())
                .param("limit", pageable.getPageSize()).param("offset", pageable.getOffset())
                .query(this::mapContact).list();
        long total = jdbc.sql("""
                SELECT COUNT(*) FROM work_overlap_contract_contacts
                WHERE contract_no = :contractNo AND contact_group = :contactGroup
                """).param("contractNo", contractNo).param("contactGroup", group.name()).query(Long.class).single();
        return new PageImpl<>(rows, pageable, total);
    }

    @Override
    public Optional<WorkOverlapContact> insertContact(String contractNo, WorkOverlapContact.Group group, WorkOverlapContact.Input input, String actor) {
        var statement = jdbc.sql("""
                INSERT INTO work_overlap_contract_contacts
                    (contract_no, contact_group, responsibility, department, name, phone_ciphertext, created_id, last_changed_id)
                SELECT contract_no, :contactGroup, :responsibility, :department, :name, :phoneCiphertext, :actor, :actor
                FROM work_overlap_contracts WHERE contract_no = :contractNo
                FOR KEY SHARE
                RETURNING id, responsibility, department, name, phone_ciphertext
                """);
        return bindContact(statement, contractNo, group, input, actor).query(this::mapContact).optional();
    }

    @Override
    public Optional<WorkOverlapContact> updateContact(String contractNo, WorkOverlapContact.Group group, long id,
                                                      WorkOverlapContact.Input input, String actor) {
        var statement = jdbc.sql("""
                UPDATE work_overlap_contract_contacts
                SET responsibility = :responsibility, department = :department, name = :name,
                    phone_ciphertext = :phoneCiphertext, last_changed_at = CURRENT_TIMESTAMP, last_changed_id = :actor
                WHERE contract_no = :contractNo AND contact_group = :contactGroup AND id = :id
                RETURNING id, responsibility, department, name, phone_ciphertext
                """).param("id", id);
        return bindContact(statement, contractNo, group, input, actor).query(this::mapContact).optional();
    }

    @Override
    public boolean deleteContact(String contractNo, WorkOverlapContact.Group group, long id) {
        return jdbc.sql("""
                DELETE FROM work_overlap_contract_contacts
                WHERE contract_no = :contractNo AND contact_group = :contactGroup AND id = :id
                """).param("contractNo", contractNo).param("contactGroup", group.name()).param("id", id).update() == 1;
    }

    @Override
    public Page<WorkOverlapTeamComment> findComments(String contractNo, Pageable pageable) {
        var rows = jdbc.sql("""
                SELECT id, author, comment, commented_at, created_id
                FROM work_overlap_contract_team_comments
                WHERE contract_no = :contractNo
                ORDER BY commented_at DESC, id DESC LIMIT :limit OFFSET :offset
                """).param("contractNo", contractNo)
                .param("limit", pageable.getPageSize()).param("offset", pageable.getOffset())
                .query(this::mapComment).list();
        long total = jdbc.sql("SELECT COUNT(*) FROM work_overlap_contract_team_comments WHERE contract_no = :contractNo")
                .param("contractNo", contractNo).query(Long.class).single();
        return new PageImpl<>(rows, pageable, total);
    }

    @Override
    public Optional<WorkOverlapTeamComment> insertComment(String contractNo, WorkOverlapTeamComment.Input input, Instant commentedAt, String actor) {
        return jdbc.sql("""
                INSERT INTO work_overlap_contract_team_comments
                    (contract_no, author, comment, commented_at, created_id, last_changed_id)
                SELECT contract_no, :author, :comment, :commentedAt, :actor, :actor
                FROM work_overlap_contracts WHERE contract_no = :contractNo
                FOR KEY SHARE
                RETURNING id, author, comment, commented_at, created_id
                """).param("contractNo", contractNo).param("author", input.author()).param("comment", input.comment())
                .param("commentedAt", commentedAt.atOffset(ZoneOffset.UTC)).param("actor", actor)
                .query(this::mapComment).optional();
    }

    @Override
    public Optional<WorkOverlapTeamComment> updateComment(String contractNo, long id, WorkOverlapTeamComment.Input input, String actor) {
        return jdbc.sql("""
                UPDATE work_overlap_contract_team_comments
                SET author = :author, comment = :comment, last_changed_at = CURRENT_TIMESTAMP, last_changed_id = :actor
                WHERE contract_no = :contractNo AND id = :id
                RETURNING id, author, comment, commented_at, created_id
                """).param("contractNo", contractNo).param("id", id).param("author", input.author())
                .param("comment", input.comment()).param("actor", actor).query(this::mapComment).optional();
    }

    @Override
    public Optional<String> findCommentCreator(String contractNo, long id) {
        return jdbc.sql("""
                SELECT created_id FROM work_overlap_contract_team_comments
                WHERE contract_no = :contractNo AND id = :id
                """).param("contractNo", contractNo).param("id", id).query(String.class).optional();
    }

    @Override
    public boolean deleteComment(String contractNo, long id) {
        return jdbc.sql("""
                DELETE FROM work_overlap_contract_team_comments
                WHERE contract_no = :contractNo AND id = :id
                """).param("contractNo", contractNo).param("id", id).update() == 1;
    }

    private JdbcClient.StatementSpec bindContact(JdbcClient.StatementSpec statement, String contractNo,
                                                 WorkOverlapContact.Group group, WorkOverlapContact.Input input, String actor) {
        return statement.param("contractNo", contractNo).param("contactGroup", group.name()).param("actor", actor)
                .param("responsibility", input.responsibility()).param("department", input.department()).param("name", input.name())
                .param("phoneCiphertext", input.phone() == null ? null : crypto.encrypt(input.phone()));
    }

    private WorkOverlapContact mapContact(ResultSet rs, int rowNum) throws SQLException {
        String ciphertext = rs.getString("phone_ciphertext");
        return new WorkOverlapContact(rs.getLong("id"), rs.getString("responsibility"), rs.getString("department"),
                rs.getString("name"), ciphertext == null ? null : crypto.decrypt(ciphertext));
    }

    private WorkOverlapTeamComment mapComment(ResultSet rs, int rowNum) throws SQLException {
        return new WorkOverlapTeamComment(rs.getLong("id"), rs.getString("author"), rs.getString("comment"),
                rs.getObject("commented_at", OffsetDateTime.class).toInstant(), rs.getString("created_id"));
    }
}
