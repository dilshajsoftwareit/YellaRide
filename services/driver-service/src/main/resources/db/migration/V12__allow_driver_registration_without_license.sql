
-- Allow driver profile creation before KYC licence submission.
-- Existing unique and check constraints remain intact.

ALTER TABLE drivers
    ALTER COLUMN license_number DROP NOT NULL;
