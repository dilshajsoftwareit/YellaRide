CREATE TABLE driver_profile_details (
    id UUID PRIMARY KEY,
    driver_id UUID NOT NULL UNIQUE,
    avatar_uri VARCHAR(2048),
    gender VARCHAR(30),
    emergency_contact_phone VARCHAR(15),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
 
    CONSTRAINT fk_driver_profile_details_driver
        FOREIGN KEY (driver_id)
        REFERENCES drivers(id)
        ON DELETE CASCADE,
 
    CONSTRAINT chk_driver_profile_gender
        CHECK (
            gender IS NULL OR gender IN (
                'male',
                'female',
                'other',
                'prefer_not_to_say'
            )
        )
);