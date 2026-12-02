CREATE TABLE cheileng.submission_stat_clients (
    code varchar(50) PRIMARY KEY,
    client_name varchar(300) NOT NULL,
    sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
    enabled boolean NOT NULL DEFAULT true
);

ALTER TABLE cheileng.bid_notices
    ADD COLUMN submission_stat_client_code varchar(50)
        REFERENCES cheileng.submission_stat_clients(code);

CREATE INDEX ix_bid_notices_submission_stat_client_code
    ON cheileng.bid_notices(submission_stat_client_code)
    WHERE submission_stat_client_code IS NOT NULL;

INSERT INTO cheileng.system_menus (menu_code, menu_name, parent_menu_code, menu_path, sort_seq)
SELECT 'PQ_SUBMIT_STAT_CLIENTS', '제출현황 통계 기초정보', source.parent_menu_code,
       '/pq/submit-stat-clients', COALESCE(source.sort_seq + 1, 0)
FROM (SELECT 1) AS seed
LEFT JOIN LATERAL (
    SELECT parent_menu_code, sort_seq
    FROM cheileng.system_menus
    WHERE menu_path = '/pq/submit-stat'
    ORDER BY menu_code
    LIMIT 1
) AS source ON true
ON CONFLICT (menu_code) DO NOTHING;

INSERT INTO cheileng.role_permissions (role_code, menu_code, read_yn, create_yn, update_yn, delete_yn)
SELECT role_code, 'PQ_SUBMIT_STAT_CLIENTS', true, true, true, false
FROM cheileng.auth_roles
WHERE role_code = 'ADMIN'
ON CONFLICT (role_code, menu_code) DO NOTHING;
