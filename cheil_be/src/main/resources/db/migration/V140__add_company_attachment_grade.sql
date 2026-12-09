ALTER TABLE cheileng.company_attachments ADD COLUMN grade varchar(50);

COMMENT ON COLUMN cheileng.company_attachments.grade IS '재정상태 건실도 등급';
