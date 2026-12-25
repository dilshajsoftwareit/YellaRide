CREATE TABLE otp_rate_limits (
    rate_key VARCHAR(64) NOT NULL,
    operation VARCHAR(16) NOT NULL,
    window_started_at TIMESTAMPTZ NOT NULL,
    request_count INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT pk_otp_rate_limits PRIMARY KEY (rate_key, operation),
    CONSTRAINT chk_otp_rate_limits_operation
        CHECK (operation IN ('SEND', 'VERIFY')),
    CONSTRAINT chk_otp_rate_limits_count
        CHECK (request_count >= 0)
);

CREATE INDEX idx_otp_rate_limits_window
    ON otp_rate_limits (window_started_at);
