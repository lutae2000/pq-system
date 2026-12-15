package com.cheil.batch.noticecleanup.adapter.out.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.datasource.unpooled.UnpooledDataSource;
import org.apache.ibatis.io.Resources;
import org.apache.ibatis.mapping.Environment;
import org.apache.ibatis.session.Configuration;
import org.apache.ibatis.session.SqlSessionFactoryBuilder;
import org.apache.ibatis.transaction.jdbc.JdbcTransactionFactory;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

class SystemNoticeCleanupMapperTest {
    @Test
    @EnabledIfEnvironmentVariable(named = "SYSTEM_NOTICE_TEST_JDBC_URL", matches = ".+")
    void deletesOldNonSystemNoticesAndKeepsTheCutoffBoundary() throws Exception {
        var dataSource = new UnpooledDataSource("org.postgresql.Driver",
                System.getenv("SYSTEM_NOTICE_TEST_JDBC_URL"),
                System.getenv("SYSTEM_NOTICE_TEST_JDBC_USER"),
                System.getenv("SYSTEM_NOTICE_TEST_JDBC_PASSWORD"));
        var configuration = new Configuration(new Environment("test", new JdbcTransactionFactory(), dataSource));
        String mapperPath = "mapper/noticecleanup/SystemNoticeCleanupMapper.xml";
        try (var mapperXml = Resources.getResourceAsStream(mapperPath)) {
            new XMLMapperBuilder(mapperXml, configuration, mapperPath, configuration.getSqlFragments()).parse();
        }

        try (var session = new SqlSessionFactoryBuilder().build(configuration).openSession();
             var statement = session.getConnection().createStatement()) {
            statement.execute("""
                    CREATE TEMP TABLE system_policies (policy_key text, policy_value text, use_yn boolean)
                    ON COMMIT DROP
                    """);
            statement.execute("""
                    CREATE TEMP TABLE system_notices (notice_type text, created_at timestamptz)
                    ON COMMIT DROP
                    """);
            statement.execute("""
                    INSERT INTO pg_temp.system_policies VALUES
                        ('SYSTEM_NOTICE_RETENTION_DAYS', '14', TRUE),
                        ('OTHER_POLICY', '1', TRUE)
                    """);
            statement.execute("""
                    INSERT INTO pg_temp.system_notices VALUES
                        ('SY', CURRENT_TIMESTAMP - INTERVAL '15 days'),
                        ('sy', CURRENT_TIMESTAMP - INTERVAL '15 days'),
                        ('BC', CURRENT_TIMESTAMP - INTERVAL '15 days'),
                        ('BUSINESS', CURRENT_TIMESTAMP - INTERVAL '15 days'),
                        ('CP', CURRENT_TIMESTAMP - INTERVAL '15 days'),
                        ('ND', CURRENT_TIMESTAMP - INTERVAL '15 days'),
                        ('FUTURE_CODE', CURRENT_TIMESTAMP - INTERVAL '15 days'),
                        ('AT_CUTOFF', CURRENT_TIMESTAMP - INTERVAL '336 hours'),
                        ('RECENT', CURRENT_TIMESTAMP - INTERVAL '1 day')
                    """);
            var mapper = session.getMapper(SystemNoticeCleanupMapper.class);
            assertThat(mapper.findEnabledRetentionDays()).isEqualTo("14");
            assertThat(mapper.deleteExpiredNonSystemNotices(14)).isEqualTo(5);
            assertThat(mapper.deleteExpiredNonSystemNotices(14)).isZero();
            try (var rows = statement.executeQuery("SELECT notice_type FROM pg_temp.system_notices")) {
                var remaining = new ArrayList<String>();
                while (rows.next()) {
                    remaining.add(rows.getString(1));
                }
                assertThat(remaining).containsExactlyInAnyOrder("SY", "sy", "AT_CUTOFF", "RECENT");
            }
            statement.executeUpdate("UPDATE pg_temp.system_policies SET use_yn = FALSE");
            assertThat(mapper.findEnabledRetentionDays()).isNull();
        }
    }
}
