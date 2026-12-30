-- V9: Support vehicle photo uploads.

ALTER TABLE vehicle_documents
    DROP CONSTRAINT IF EXISTS chk_vehicle_documents_type;

ALTER TABLE vehicle_documents
    ADD CONSTRAINT chk_vehicle_documents_type
    CHECK (
        document_type IN (
            'AADHAAR',
            'PAN',
            'DRIVING_LICENCE',
            'REGISTRATION_CERTIFICATE',
            'INSURANCE',
            'POLLUTION_UNDER_CONTROL',
            'FITNESS_CERTIFICATE',
            'PERMIT',
            'VEHICLE_PHOTO',
            'OTHER'
        )
    );
