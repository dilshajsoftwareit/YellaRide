
-- =========================================================
-- V3: CREATE VEHICLE DOCUMENTS TABLE
-- =========================================================

CREATE TABLE vehicle_documents (

    id UUID PRIMARY KEY,

    vehicle_id UUID NOT NULL,

    document_type VARCHAR(30) NOT NULL,

    document_number VARCHAR(100),

    file_url VARCHAR(1000) NOT NULL,

    issue_date DATE,

    expiry_date DATE,

    verification_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',

    rejection_reason VARCHAR(500),

    verified_by UUID,

    verified_at TIMESTAMP WITH TIME ZONE,

    submitted_at TIMESTAMP WITH TIME ZONE NOT NULL,

    created_at TIMESTAMP WITH TIME ZONE NOT NULL,

    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,

    CONSTRAINT uk_vehicle_document_type_number
        UNIQUE (
            vehicle_id,
            document_type,
            document_number
        )
);

-- Vehicle document indexes

CREATE INDEX idx_vehicle_documents_vehicle_id
    ON vehicle_documents(vehicle_id);

CREATE INDEX idx_vehicle_documents_verification_status
    ON vehicle_documents(verification_status);


-- =========================================================
-- V3: CREATE VEHICLE VERIFICATIONS TABLE
-- =========================================================

CREATE TABLE vehicle_verifications (

    id UUID PRIMARY KEY,

    document_id UUID NOT NULL,

    verification_status VARCHAR(30) NOT NULL,

    verification_source VARCHAR(50) NOT NULL,

    provider_reference VARCHAR(150),

    verification_message VARCHAR(1000),

    verified_by UUID,

    verified_at TIMESTAMP WITH TIME ZONE,

    created_at TIMESTAMP WITH TIME ZONE NOT NULL,

    CONSTRAINT fk_vehicle_verification_document
        FOREIGN KEY (document_id)
        REFERENCES vehicle_documents(id)
);

-- Vehicle verification indexes

CREATE INDEX idx_vehicle_verifications_document_id
    ON vehicle_verifications(document_id);

CREATE INDEX idx_vehicle_verifications_status
    ON vehicle_verifications(verification_status);
