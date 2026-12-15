INSERT INTO cheileng.system_policies (
    policy_key, policy_name, policy_value, value_type, sort_seq, use_yn, description
) VALUES (
    'SYSTEM_NOTICE_RETENTION_DAYS', '업무 알림 보관 기간', '14', 'NUMBER', 70, TRUE,
    '시스템 공지(SY)를 제외하고 생성 후 설정한 일수가 지난 알림을 삭제합니다.'
)
ON CONFLICT (policy_key) DO NOTHING;
