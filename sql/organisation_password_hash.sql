ALTER TABLE Organisation
    ADD COLUMN IF NOT EXISTS passwordHash text;

ALTER TABLE Organisation
    ALTER COLUMN approvalStatus DROP DEFAULT;

ALTER TABLE Organisation
    ALTER COLUMN approvalStatus TYPE boolean
    USING approvalStatus::text IN ('1', 'true');

ALTER TABLE Organisation
    ALTER COLUMN approvalStatus SET DEFAULT false;
