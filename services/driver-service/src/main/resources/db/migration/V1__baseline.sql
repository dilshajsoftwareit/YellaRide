

-- V1: Create Driver Service tables
 
CREATE TABLE drivers (

    id UUID PRIMARY KEY,

    user_id UUID NOT NULL UNIQUE,

    license_number VARCHAR(50) UNIQUE,

    driver_status VARCHAR(20) NOT NULL DEFAULT 'INACTIVE',

    verification_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',

    created_at TIMESTAMP WITH TIME ZONE NOT NULL,

    updated_at TIMESTAMP WITH TIME ZONE NOT NULL

);

 