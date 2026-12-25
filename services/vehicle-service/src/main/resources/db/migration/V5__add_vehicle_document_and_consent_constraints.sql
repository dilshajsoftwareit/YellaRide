-- =========================================================
-- V5: ADD VEHICLE DOCUMENT AND CONSENT DATA INTEGRITY RULES
-- =========================================================

-- Ensure every vehicle document belongs to an existing vehicle.
ALTER TABLE vehicle_documents
ADD CONSTRAINT fk_vehicle_documents_vehicle
FOREIGN KEY (vehicle_id)
REFERENCES vehicles(id);

-- Restrict document types to supported application enum values.
ALTER TABLE vehicle_documents
ADD CONSTRAINT chk_vehicle_documents_type
CHECK (
    document_type IN (
        'REGISTRATION_CERTIFICATE',
        'INSURANCE',
        'POLLUTION_UNDER_CONTROL',
        'FITNESS_CERTIFICATE',
        'PERMIT',
        'OTHER'
    )
);

-- Restrict document verification statuses to supported enum values.
ALTER TABLE vehicle_documents
ADD CONSTRAINT chk_vehicle_documents_verification_status
CHECK (
    verification_status IN (
        'PENDING',
        'UNDER_REVIEW',
        'VERIFIED',
        'REJECTED',
        'EXPIRED',
        'RESUBMISSION_REQUIRED'
    )
);

-- A verified ownership consent must have a verification timestamp.
ALTER TABLE vehicle_ownership_consents
ADD CONSTRAINT chk_ownership_consent_verified_timestamp
CHECK (
    consent_status <> 'VERIFIED'
    OR verified_at IS NOT NULL
);

-- =========================================================
-- END V5
-- =========================================================
