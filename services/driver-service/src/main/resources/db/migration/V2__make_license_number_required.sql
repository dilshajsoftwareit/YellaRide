
ALTER TABLE drivers
ALTER COLUMN license_number SET NOT NULL;

ALTER TABLE drivers
ADD CONSTRAINT chk_driver_license_not_blank
CHECK (LENGTH(BTRIM(license_number)) > 0);