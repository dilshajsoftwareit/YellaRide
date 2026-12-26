
ALTER TABLE drivers
ADD COLUMN training_completed BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE drivers
ADD COLUMN training_completed_at TIMESTAMPTZ;
