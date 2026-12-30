-- Add private object-storage metadata while preserving legacy file URLs.
-- Existing document records remain unchanged and identifiable as legacy records.

ALTER TABLE vehicle_documents
    ALTER COLUMN file_url DROP NOT NULL;

ALTER TABLE vehicle_documents
    ADD COLUMN storage_provider VARCHAR(20),
    ADD COLUMN storage_bucket VARCHAR(255),
    ADD COLUMN storage_key VARCHAR(1024),
    ADD COLUMN content_type VARCHAR(100),
    ADD COLUMN file_size_bytes BIGINT,
    ADD COLUMN original_file_name VARCHAR(255),
    ADD COLUMN checksum_sha256 VARCHAR(64);

-- Legacy records have all storage metadata NULL.
-- New storage records must have all metadata populated and valid.
ALTER TABLE vehicle_documents
    ADD CONSTRAINT chk_vehicle_document_storage_metadata
    CHECK (
        (
            storage_provider IS NULL
            AND storage_bucket IS NULL
            AND storage_key IS NULL
            AND content_type IS NULL
            AND file_size_bytes IS NULL
            AND original_file_name IS NULL
            AND checksum_sha256 IS NULL
        )
        OR
        (
            storage_provider IS NOT NULL
            AND BTRIM(storage_provider) <> ''
            AND storage_bucket IS NOT NULL
            AND BTRIM(storage_bucket) <> ''
            AND storage_key IS NOT NULL
            AND BTRIM(storage_key) <> ''
            AND content_type IS NOT NULL
            AND BTRIM(content_type) <> ''
            AND file_size_bytes IS NOT NULL
            AND file_size_bytes > 0
            AND original_file_name IS NOT NULL
            AND BTRIM(original_file_name) <> ''
            AND checksum_sha256 IS NOT NULL
            AND checksum_sha256 ~ '^[0-9a-f]{64}$'
        )
    );

-- Every document must have either a legacy file URL or a storage object key.
ALTER TABLE vehicle_documents
    ADD CONSTRAINT chk_vehicle_document_file_location
    CHECK (
        (
            file_url IS NOT NULL
            AND BTRIM(file_url) <> ''
        )
        OR
        (
            storage_key IS NOT NULL
            AND BTRIM(storage_key) <> ''
        )
    );

-- Prevent invalid file sizes.
ALTER TABLE vehicle_documents
    ADD CONSTRAINT chk_vehicle_document_file_size
    CHECK (
        file_size_bytes IS NULL
        OR file_size_bytes > 0
    );

-- Prevent two document records from referencing the same object location.
CREATE UNIQUE INDEX uk_vehicle_document_storage_location
    ON vehicle_documents(storage_bucket, storage_key)
    WHERE storage_key IS NOT NULL;
