ALTER TABLE cheileng.work_overlap_contract_engineers
    ADD COLUMN sequence_no integer;

WITH numbered AS (
    SELECT ctid, ROW_NUMBER() OVER (PARTITION BY contract_no, engr_id ORDER BY participation_date NULLS LAST, ctid) AS sequence_no
    FROM cheileng.work_overlap_contract_engineers
)
UPDATE cheileng.work_overlap_contract_engineers engineer
SET sequence_no = numbered.sequence_no - 1
FROM numbered
WHERE engineer.ctid = numbered.ctid AND numbered.sequence_no > 1;

ALTER TABLE cheileng.work_overlap_contract_engineers
    ADD CONSTRAINT ck_work_overlap_engineer_sequence_positive CHECK (sequence_no > 0);

CREATE UNIQUE INDEX uq_work_overlap_engineer_without_sequence
    ON cheileng.work_overlap_contract_engineers (contract_no, engr_id)
    WHERE sequence_no IS NULL;

CREATE UNIQUE INDEX uq_work_overlap_engineer_with_sequence
    ON cheileng.work_overlap_contract_engineers (contract_no, engr_id, sequence_no)
    WHERE sequence_no IS NOT NULL;

COMMENT ON COLUMN cheileng.work_overlap_contract_engineers.sequence_no IS '참여 차수';
