-- ==============================================================================
-- OpsPilot Migration 015: Marketplace, Global Customer Identity & Direct Gateway Schema
-- Phase 2A: Additive Database Foundation
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Ensure composite unique constraint on customers (organization_id, id)
-- Required to enforce cross-tenant integrity via composite foreign key in memberships.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uq_customers_org_id'
    ) THEN
        ALTER TABLE customers ADD CONSTRAINT uq_customers_org_id UNIQUE (organization_id, id);
    END IF;
END $$;

-- 2. Global Customer Identity
-- Represents a single cross-organization customer identity.
CREATE TABLE IF NOT EXISTS global_customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    phone VARCHAR(50),
    password_hash VARCHAR(255) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED')),
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Case-insensitive unique index on email
CREATE UNIQUE INDEX IF NOT EXISTS idx_global_customers_email_lower 
ON global_customers (LOWER(email));

CREATE INDEX IF NOT EXISTS idx_global_customers_phone 
ON global_customers (phone) WHERE phone IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_global_customers_status 
ON global_customers (status);

-- 3. Global Customer Memberships (Junction table to tenant-scoped customer records)
-- Enforces that a customer record belonging to Org B cannot be linked to Org A.
CREATE TABLE IF NOT EXISTS global_customer_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    global_customer_id UUID NOT NULL REFERENCES global_customers(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_global_customer_org UNIQUE (global_customer_id, organization_id),
    CONSTRAINT uq_global_customer_local_cust UNIQUE (customer_id),
    CONSTRAINT fk_gcm_org_customer FOREIGN KEY (organization_id, customer_id) 
        REFERENCES customers(organization_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_gcm_global_customer ON global_customer_memberships(global_customer_id);
CREATE INDEX IF NOT EXISTS idx_gcm_org ON global_customer_memberships(organization_id);
CREATE INDEX IF NOT EXISTS idx_gcm_customer ON global_customer_memberships(customer_id);

-- 4. Organization Marketplace Profiles
-- Public listing attributes per organization. Defaults to disabled and PENDING.
CREATE TABLE IF NOT EXISTS organization_marketplace_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    is_enabled BOOLEAN NOT NULL DEFAULT false,
    approval_status VARCHAR(50) NOT NULL DEFAULT 'PENDING' CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED')),
    public_slug VARCHAR(180) NOT NULL,
    tagline VARCHAR(255),
    description TEXT,
    service_city VARCHAR(100),
    service_state VARCHAR(100),
    service_postal_code VARCHAR(30),
    service_radius_km NUMERIC(6, 2) DEFAULT 25.00,
    approved_at TIMESTAMPTZ,
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_marketplace_profile_org UNIQUE (organization_id),
    CONSTRAINT chk_marketplace_profile_approved 
        CHECK (approval_status != 'APPROVED' OR approved_at IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_marketplace_profile_slug_lower 
ON organization_marketplace_profiles (LOWER(public_slug));

CREATE INDEX IF NOT EXISTS idx_marketplace_profile_lookup 
ON organization_marketplace_profiles (is_enabled, approval_status);

CREATE INDEX IF NOT EXISTS idx_marketplace_profile_city 
ON organization_marketplace_profiles (service_city) WHERE service_city IS NOT NULL;

-- 5. Organization-Scoped Payment Gateway Configuration
-- Direct merchant credentials. Never store plaintext secrets.
CREATE TABLE IF NOT EXISTS organization_payment_gateways (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    provider VARCHAR(50) NOT NULL DEFAULT 'RAZORPAY' CHECK (provider IN ('RAZORPAY')),
    key_id VARCHAR(120) NOT NULL,
    encrypted_secret TEXT NOT NULL,
    encrypted_webhook_secret TEXT,
    is_active BOOLEAN NOT NULL DEFAULT false,
    verification_status VARCHAR(50) NOT NULL DEFAULT 'UNVERIFIED' CHECK (verification_status IN ('UNVERIFIED', 'VERIFIED', 'FAILED')),
    verified_at TIMESTAMPTZ,
    verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
    last_verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_org_payment_gateway UNIQUE (organization_id, provider),
    CONSTRAINT chk_org_payment_gateway_verified 
        CHECK (verification_status != 'VERIFIED' OR (verified_at IS NOT NULL AND is_active IS TRUE))
);

CREATE INDEX IF NOT EXISTS idx_org_payment_gateways_org 
ON organization_payment_gateways (organization_id);

CREATE INDEX IF NOT EXISTS idx_org_payment_gateways_status 
ON organization_payment_gateways (is_active, verification_status);

-- 6. Service Request Attribution
-- Link optional global_customer_id for marketplace requests without modifying existing sources.
ALTER TABLE service_requests 
ADD COLUMN IF NOT EXISTS global_customer_id UUID REFERENCES global_customers(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_sr_global_customer 
ON service_requests(global_customer_id);
