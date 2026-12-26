

-- V3: Create Driver Availability table
 
CREATE TABLE driver_availability (
 
    id UUID PRIMARY KEY,
 
    driver_id UUID NOT NULL UNIQUE,
 
    availability_status VARCHAR(20) NOT NULL DEFAULT 'OFFLINE',
 
    last_active_at TIMESTAMP WITH TIME ZONE,
 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
 
    CONSTRAINT fk_driver_availability_driver

        FOREIGN KEY (driver_id)

        REFERENCES drivers(id),
 
    CONSTRAINT chk_driver_availability_status

        CHECK (

            availability_status IN (

                'OFFLINE',

                'AVAILABLE',

                'BUSY'

            )

        )

);
 
-- Index for availability status queries

CREATE INDEX idx_driver_availability_status

ON driver_availability(availability_status);

 