
-- Remove obsolete OTP verification fields from driver documents.
-- V9 remains unchanged because it has already been applied.

ALTER TABLE driver_documents
    DROP COLUMN IF EXISTS otp_verified,
    DROP COLUMN IF EXISTS otp_verified_at,
    DROP COLUMN IF EXISTS otp_provider_reference;
