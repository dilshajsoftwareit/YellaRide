ALTER TABLE vehicle_documents
    ADD COLUMN document_sub_type VARCHAR(30);

ALTER TABLE vehicle_documents
    ADD CONSTRAINT chk_vehicle_document_sub_type
    CHECK (
        document_sub_type IS NULL
        OR (
            document_type = 'VEHICLE_PHOTO'
            AND document_sub_type IN ('FRONT', 'REAR', 'SIDE')
        )
    );

CREATE INDEX idx_vehicle_documents_photo_angle
    ON vehicle_documents (
        vehicle_id,
        document_type,
        document_sub_type
    );
