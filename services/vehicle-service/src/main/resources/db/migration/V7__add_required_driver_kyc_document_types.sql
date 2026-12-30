-- Add the mandatory driver KYC document types.
-- Existing document records and V1-V6 migrations remain unchanged.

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
            'OTHER'
        )
    );
