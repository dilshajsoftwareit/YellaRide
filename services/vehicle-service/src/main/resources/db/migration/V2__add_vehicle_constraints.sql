
ALTER TABLE vehicles
ADD CONSTRAINT chk_vehicles_status
CHECK (
    status IN (
        'PENDING',
        'UNDER_REVIEW',
        'ACTIVE',
        'REJECTED',
        'SUSPENDED'
    )
);
