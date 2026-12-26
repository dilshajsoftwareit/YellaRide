ALTER TABLE drivers
    ADD COLUMN last_kyc_rejection_reason VARCHAR(500);

ALTER TABLE drivers
    ADD COLUMN last_kyc_rejected_at TIMESTAMPTZ;