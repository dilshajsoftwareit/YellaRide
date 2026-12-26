CREATE TABLE driver_payout_details (
    id UUID PRIMARY KEY,
    driver_id UUID NOT NULL UNIQUE,

    mode VARCHAR(10) NOT NULL,

    account_holder VARCHAR(120),
    account_number_encrypted VARCHAR(512),

    ifsc_code VARCHAR(11),
    bank_name VARCHAR(120),
    branch_name VARCHAR(120),

    upi_id_encrypted VARCHAR(512),

    verified BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_driver_payout_details_driver
        FOREIGN KEY (driver_id)
        REFERENCES drivers(id)
        ON DELETE CASCADE,

    CONSTRAINT chk_driver_payout_mode
        CHECK (mode IN ('bank', 'upi')),

    CONSTRAINT chk_driver_payout_required_fields
        CHECK (
            (
                mode = 'bank'
                AND account_holder IS NOT NULL
                AND account_number_encrypted IS NOT NULL
                AND ifsc_code IS NOT NULL
                AND bank_name IS NOT NULL
                AND branch_name IS NOT NULL
                AND upi_id_encrypted IS NULL
            )
            OR
            (
                mode = 'upi'
                AND upi_id_encrypted IS NOT NULL
                AND account_number_encrypted IS NULL
                AND account_holder IS NULL
                AND ifsc_code IS NULL
                AND bank_name IS NULL
                AND branch_name IS NULL
            )
        )
);

CREATE INDEX idx_driver_payout_details_driver_id
    ON driver_payout_details(driver_id);