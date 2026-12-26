CREATE TABLE driver_documents (
    id UUID PRIMARY KEY,
    driver_id UUID NOT NULL,

    document_type VARCHAR(30) NOT NULL,
    storage_key VARCHAR(512) NOT NULL,

    original_file_name VARCHAR(255),
    content_type VARCHAR(100),

    status VARCHAR(30) NOT NULL DEFAULT 'UPLOADED',

    document_number_encrypted VARCHAR(512),
    expiry_date DATE,

    rejection_reason VARCHAR(500),

    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_driver_documents_driver
        FOREIGN KEY (driver_id)
        REFERENCES drivers(id)
        ON DELETE CASCADE,

    CONSTRAINT uk_driver_document_type
        UNIQUE (driver_id, document_type),

    CONSTRAINT chk_driver_document_type
        CHECK (document_type IN ('LICENCE', 'RC', 'AADHAAR', 'PAN')),

    CONSTRAINT chk_driver_document_status
        CHECK (
            status IN (
                'PENDING',
                'UPLOADED',
                'UNDER_REVIEW',
                'APPROVED',
                'REJECTED',
                'EXPIRED',
                'VERIFICATION_FAILED'
            )
        )
);

CREATE INDEX idx_driver_documents_driver_id
    ON driver_documents(driver_id);

CREATE INDEX idx_driver_documents_status
    ON driver_documents(status);