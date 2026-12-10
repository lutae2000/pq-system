ALTER TABLE cheileng.work_overlap_contract_engineers
    ADD COLUMN id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY;

COMMENT ON COLUMN cheileng.work_overlap_contract_engineers.id IS '참여기술인 행 식별자';
