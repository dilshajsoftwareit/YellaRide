CREATE TABLE vehicles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    driver_id UUID NOT NULL,
    vehicle_type VARCHAR(20) NOT NULL,
    registration_number VARCHAR(20) NOT NULL UNIQUE,
    make VARCHAR(80),
    model VARCHAR(80),
    manufacturing_year INTEGER,
    fuel_type VARCHAR(20),
    colour VARCHAR(40),
    ownership_type VARCHAR(20) NOT NULL,
    owner_mobile VARCHAR(15),
    owner_consent_verified BOOLEAN NOT NULL DEFAULT FALSE,
    declaration_accepted_at TIMESTAMPTZ,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_vehicles_driver_id ON vehicles(driver_id);
