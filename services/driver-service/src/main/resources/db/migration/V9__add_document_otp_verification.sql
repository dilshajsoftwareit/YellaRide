-- Track OTP verification for each driver document.

ALTER TABLE driver_documents
ADD COLUMN otp_verified BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE driver_documents
ADD COLUMN otp_verified_at TIMESTAMPTZ;

ALTER TABLE driver_documents
ADD COLUMN otp_provider_reference VARCHAR(150);