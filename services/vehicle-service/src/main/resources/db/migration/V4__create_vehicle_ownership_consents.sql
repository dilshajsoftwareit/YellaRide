
-- =========================================================
-- V4: CREATE VEHICLE OWNERSHIP CONSENTS TABLE
-- =========================================================

CREATE TABLE vehicle_ownership_consents (

    id UUID PRIMARY KEY,

    vehicle_id UUID NOT NULL,

    driver_id UUID NOT NULL,

    owner_mobile VARCHAR(15) NOT NULL,

    consent_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',

    otp_reference VARCHAR(150),

    otp_hash VARCHAR(64),

    otp_expires_at TIMESTAMP WITH TIME ZONE,

    otp_attempts INTEGER NOT NULL DEFAULT 0,

    verified_at TIMESTAMP WITH TIME ZONE,

    rejection_reason VARCHAR(500),

    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_ownership_consent_vehicle
        FOREIGN KEY (vehicle_id)
        REFERENCES vehicles(id),

    CONSTRAINT chk_ownership_consent_status
        CHECK (
            consent_status IN (
                'PENDING',
                'OTP_SENT',
                'VERIFIED',
                'REJECTED',
                'EXPIRED',
                'CANCELLED'
            )
        ),

    CONSTRAINT chk_ownership_consent_otp_attempts
        CHECK (otp_attempts >= 0)

);

-- =========================================================
-- INDEXES
-- =========================================================

CREATE INDEX idx_consent_vehicle_id
    ON vehicle_ownership_consents(vehicle_id);

CREATE INDEX idx_consent_driver_id
    ON vehicle_ownership_consents(driver_id);

CREATE INDEX idx_consent_status
    ON vehicle_ownership_consents(consent_status);

CREATE INDEX idx_consent_created_at
    ON vehicle_ownership_consents(created_at);

-- =========================================================
-- END V4
-- =========================================================