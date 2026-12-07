INSERT INTO cheileng.notification_topics (
    notification_code, notification_name, description, menu_path, sort_seq, use_yn
) VALUES (
    'WORK_OVERLAP_CONTRACT_CHANGE', '업무중복도 계약 변경',
    '업무중복도 계약이 등록, 수정, 삭제되면 알림을 받습니다.',
    '/work-overlap/contracts', 40, TRUE
)
ON CONFLICT (menu_path) DO NOTHING;
