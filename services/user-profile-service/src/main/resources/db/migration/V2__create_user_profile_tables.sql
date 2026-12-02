-- V2: Create User Profile Service tables.

-- This service owns common user accounts and passenger data.

-- Driver-specific information belongs to Driver Service.

-- 1. Common user accounts

CREATE TABLE users (

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    full_name VARCHAR(150) NOT NULL,

    email VARCHAR(255),

    phone_number VARCHAR(20),

    password_hash VARCHAR(255),

    account_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',

    email_verified BOOLEAN NOT NULL DEFAULT FALSE,

    phone_verified BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_users_contact

        CHECK (email IS NOT NULL OR phone_number IS NOT NULL),

    CONSTRAINT chk_users_account_status

        CHECK (account_status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED', 'DELETED'))

);

CREATE UNIQUE INDEX uk_users_email_lower

    ON users (LOWER(email))

    WHERE email IS NOT NULL;

CREATE UNIQUE INDEX uk_users_phone_number

    ON users (phone_number)

    WHERE phone_number IS NOT NULL;


-- 2. Passenger-specific profiles

CREATE TABLE passenger_profiles (

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL UNIQUE,

    profile_photo_url VARCHAR(500),

    date_of_birth DATE,

    gender VARCHAR(30),

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_passenger_profiles_user

        FOREIGN KEY (user_id)

        REFERENCES users(id)

        ON DELETE CASCADE

);


-- 3. Saved passenger addresses

CREATE TABLE user_addresses (

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL,

    address_label VARCHAR(50) NOT NULL,

    address_type VARCHAR(30) NOT NULL,

    address_line VARCHAR(500) NOT NULL,

    city VARCHAR(100),

    state VARCHAR(100),

    postal_code VARCHAR(15),

    country VARCHAR(100) NOT NULL DEFAULT 'India',

    latitude NUMERIC(10, 7),

    longitude NUMERIC(10, 7),

    is_default BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_user_addresses_user

        FOREIGN KEY (user_id)

        REFERENCES users(id)

        ON DELETE CASCADE,

    CONSTRAINT chk_user_address_type

        CHECK (address_type IN ('HOME', 'WORK', 'OTHER')),

    CONSTRAINT chk_user_address_latitude

        CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),

    CONSTRAINT chk_user_address_longitude

        CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180)

);

CREATE INDEX idx_user_addresses_user_id

    ON user_addresses(user_id);


-- 4. Passenger application preferences

CREATE TABLE user_preferences (

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL UNIQUE,

    preferred_language VARCHAR(20) NOT NULL DEFAULT 'en',

    push_notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,

    email_notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,

    sms_notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_user_preferences_user

        FOREIGN KEY (user_id)

        REFERENCES users(id)

        ON DELETE CASCADE

);

-- Index for account status queries

CREATE INDEX idx_users_account_status

    ON users(account_status);
