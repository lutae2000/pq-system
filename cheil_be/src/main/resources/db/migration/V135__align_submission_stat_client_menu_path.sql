UPDATE cheileng.system_menus
SET menu_path = '/code/submit-stat-clients',
    last_changed_at = CURRENT_TIMESTAMP,
    last_changed_id = 'system'
WHERE menu_code = 'PQ_SUBMIT_STAT_CLIENTS'
  AND menu_path = '/pq/submit-stat-clients';
