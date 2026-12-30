CREATE TABLE vehicle_document_upload_sessions (
    id UUID PRIMARY KEY,
    driver_id UUID NOT NULL,
    vehicle_id UUID NOT NULL,
    document_type VARCHAR(30) NOT NULL,
    photo_angle VARCHAR(20),
    document_number VARCHAR(100),
    issue_date DATE,
    expiry_date DATE,

    storage_provider VARCHAR(20) NOT NULL,
    storage_bucket VARCHAR(255) NOT NULL,
    storage_key VARCHAR(1024) NOT NULL,

    content_type VARCHAR(100) NOT NULL,
    original_file_name VARCHAR(255) NOT NULL,
    expected_file_size_bytes BIGINT NOT NULL,

    session_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    uploaded_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,

    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,

    CONSTRAINT fk_vehicle_document_upload_session_vehicle
        FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),

    CONSTRAINT uk_vehicle_document_upload_session_storage_key
        UNIQUE (storage_bucket, storage_key),

    CONSTRAINT chk_vehicle_document_upload_session_size
        CHECK (expected_file_size_bytes > 0),

    CONSTRAINT chk_vehicle_document_upload_session_status
        CHECK (session_status IN ('PENDING', 'COMPLETED', 'EXPIRED', 'FAILED')),

    CONSTRAINT chk_vehicle_document_upload_session_expiry
        CHECK (expires_at > created_at)
);

CREATE INDEX idx_vehicle_document_upload_sessions_driver
    ON vehicle_document_upload_sessions(driver_id);

CREATE INDEX idx_vehicle_document_upload_sessions_vehicle
    ON vehicle_document_upload_sessions(vehicle_id);

CREATE INDEX idx_vehicle_document_upload_sessions_expiry
    ON vehicle_document_upload_sessions(session_status, expires_at);
