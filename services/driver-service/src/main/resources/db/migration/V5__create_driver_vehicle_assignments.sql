CREATE TABLE driver_vehicle_assignments (
    id UUID PRIMARY KEY,
    driver_id UUID NOT NULL UNIQUE,
    vehicle_id UUID NOT NULL UNIQUE,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_driver_vehicle_assignment_driver
        FOREIGN KEY (driver_id)
        REFERENCES drivers(id)
        ON DELETE CASCADE
);

CREATE INDEX idx_driver_vehicle_assignments_vehicle_id
    ON driver_vehicle_assignments(vehicle_id);