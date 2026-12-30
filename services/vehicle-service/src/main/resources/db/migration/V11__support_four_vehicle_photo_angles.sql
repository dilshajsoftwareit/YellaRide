-- Support the four-angle Driver App workflow.
-- Preserve SIDE for legacy vehicle photo records and older clients.

ALTER TABLE vehicle_documents
    DROP CONSTRAINT IF EXISTS chk_vehicle_document_sub_type;

ALTER TABLE vehicle_documents
    ADD CONSTRAINT chk_vehicle_document_sub_type
    CHECK (
        document_sub_type IS NULL
        OR (
            document_type = 'VEHICLE_PHOTO'
            AND document_sub_type IN (
                'FRONT',
                'REAR',
                'LEFT',
                'RIGHT',
                'SIDE'
            )
        )
    );
