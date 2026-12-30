-- V15: Extend driver availability with online preference and connectivity.

ALTER TABLE driver_availability
    ADD COLUMN online_preference BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE driver_availability
    ADD COLUMN connectivity_status VARCHAR(20) NOT NULL DEFAULT 'DISCONNECTED';

ALTER TABLE driver_availability
    ADD COLUMN last_heartbeat_at TIMESTAMP WITH TIME ZONE;

UPDATE driver_availability
SET online_preference =
    CASE
        WHEN availability_status IN ('AVAILABLE', 'BUSY') THEN TRUE
        ELSE FALSE
    END;

ALTER TABLE driver_availability
    ADD CONSTRAINT chk_driver_availability_connectivity
    CHECK (connectivity_status IN ('CONNECTED', 'DISCONNECTED'));

CREATE INDEX idx_driver_availability_connected_heartbeat
    ON driver_availability(last_heartbeat_at)
    WHERE connectivity_status = 'CONNECTED';
