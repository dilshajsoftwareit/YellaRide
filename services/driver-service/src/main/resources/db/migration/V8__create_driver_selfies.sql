CREATE TABLE driver_selfies (
    id UUID PRIMARY KEY,
    driver_id UUID NOT NULL UNIQUE,
    storage_key VARCHAR(512) NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_driver_selfies_driver
        FOREIGN KEY (driver_id)
        REFERENCES drivers(id)
        ON DELETE CASCADE
);

CREATE INDEX idx_driver_selfies_driver_id
    ON driver_selfies(driver_id);